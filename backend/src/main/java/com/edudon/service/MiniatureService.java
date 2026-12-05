package com.edudon.service;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Iterator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Small copies of the uploaded photos. A phone photo is often several megabytes; a card in a
 * list needs a few dozen kilobytes. Each copy is made the first time it is asked for, then
 * kept under uploads/.miniatures/, so photos uploaded before this existed get one too.
 * Originals are never touched.
 */
@Service
public class MiniatureService {

    private static final Logger log = LoggerFactory.getLogger(MiniatureService.class);

    /** The only widths served (CSS pixels × screen density), so the cache stays bounded. */
    public static final List<Integer> LARGEURS = List.of(200, 400, 800, 1600);
    static final String DOSSIER = ".miniatures";
    private static final float QUALITE = 0.82f;

    private final Path base;

    public MiniatureService(@Value("${UPLOADS_PATH:./uploads/}") String uploadsBasePath) {
        this.base = Paths.get(uploadsBasePath).toAbsolutePath().normalize();
    }

    /**
     * The small copy of {@code src} ("/uploads/dons/x.jpg") at this width, or empty when the
     * original should be served as it is (already small enough, or a format we cannot read).
     */
    public Optional<Path> miniature(String src, int largeur) {
        if (!LARGEURS.contains(largeur)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Largeur non prise en charge");
        }
        Path original = original(src);
        Path copie = chemin(base, base.relativize(original), largeur);
        try {
            if (Files.exists(copie) && !Files.getLastModifiedTime(copie).toInstant()
                    .isBefore(Files.getLastModifiedTime(original).toInstant())) {
                return Optional.of(copie);
            }
            return creer(original, copie, largeur);
        } catch (IOException | RuntimeException e) {
            log.warn("No thumbnail for {} at {}px: {}", src, largeur, e.getMessage());
            return Optional.empty();
        }
    }

    /** Where the copy of a file (path relative to the uploads folder) is kept for a width. */
    static Path chemin(Path base, Path relatif, int largeur) {
        return base.resolve(DOSSIER).resolve("w" + largeur).resolve(relatif + ".jpg");
    }

    /** Removes every copy of a deleted photo. */
    public void supprimer(Path relatif) {
        for (int largeur : LARGEURS) {
            try {
                Files.deleteIfExists(chemin(base, relatif, largeur));
            } catch (IOException e) {
                log.warn("Thumbnail of {} not deleted: {}", relatif, e.getMessage());
            }
        }
    }

    private Path original(String src) {
        if (src == null || !src.startsWith("/uploads/") || src.contains(DOSSIER)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Photo introuvable");
        }
        Path p = base.resolve(src.substring("/uploads/".length())).normalize();
        if (!p.startsWith(base) || !Files.isRegularFile(p)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Photo introuvable");
        }
        return p;
    }

    private Optional<Path> creer(Path original, Path copie, int largeur) throws IOException {
        byte[] octets = Files.readAllBytes(original);
        int orientation = ImageCleaner.orientationOf(octets);
        boolean couche = orientation >= 5;   // stored sideways: its height is the width people see

        BufferedImage image;
        int cible;
        try (ImageInputStream in = ImageIO.createImageInputStream(new java.io.ByteArrayInputStream(octets))) {
            Iterator<ImageReader> readers = in == null ? null : ImageIO.getImageReaders(in);
            if (readers == null || !readers.hasNext()) return Optional.empty();   // e.g. WebP
            ImageReader reader = readers.next();
            try {
                reader.setInput(in, true, true);
                int vue = couche ? reader.getHeight(0) : reader.getWidth(0);
                boolean jpeg = "jpeg".equalsIgnoreCase(reader.getFormatName());
                // A JPEG already this small is served as it is; a narrow PNG (often a screenshot)
                // still gets a JPEG copy at its own size, which is usually much lighter.
                if (vue <= largeur && jpeg) return Optional.empty();
                cible = Math.min(largeur, vue);
                // Decode at about twice the target size only: a 50-megapixel photo never sits in memory.
                ImageReadParam param = reader.getDefaultReadParam();
                int pas = Math.max(1, vue / (cible * 2));
                param.setSourceSubsampling(pas, pas, 0, 0);
                image = reader.read(0, param);
            } finally {
                reader.dispose();
            }
        }

        BufferedImage petite = redimensionner(image, cible, couche, orientation);
        Files.createDirectories(copie.getParent());
        Path temp = copie.resolveSibling(copie.getFileName() + "." + UUID.randomUUID() + ".tmp");
        try {
            ecrireJpeg(petite, temp);
            if (Files.size(temp) >= octets.length) return Optional.empty();   // never heavier than the original
            Files.move(temp, copie, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } finally {
            Files.deleteIfExists(temp);
        }
        return Optional.of(copie);
    }

    /** Scales to the target width as seen on screen, turns it the right way up, flattens transparency on white. */
    private static BufferedImage redimensionner(BufferedImage src, int largeur, boolean couche, int orientation) {
        int sw = src.getWidth(), sh = src.getHeight();
        double echelle = (double) largeur / (couche ? sh : sw);
        int w = Math.max(1, (int) Math.round(sw * echelle));
        int h = Math.max(1, (int) Math.round(sh * echelle));
        int outW = couche ? h : w, outH = couche ? w : h;

        BufferedImage out = new BufferedImage(outW, outH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, outW, outH);
            g.transform(orienter(orientation, w, h));
            g.drawImage(src, 0, 0, w, h, null);
        } finally {
            g.dispose();
        }
        return out;
    }

    /**
     * EXIF orientation as a transform from the stored picture (w × h) to the upright one.
     * Each case maps a stored point (x, y) to where it is seen; arguments are
     * (m00, m10, m01, m11, m02, m12) with x' = m00·x + m01·y + m02 and y' = m10·x + m11·y + m12.
     */
    static AffineTransform orienter(int orientation, int w, int h) {
        return switch (orientation) {
            case 2 -> new AffineTransform(-1, 0, 0, 1, w, 0);    // (w − x, y)        mirrored
            case 3 -> new AffineTransform(-1, 0, 0, -1, w, h);   // (w − x, h − y)    upside down
            case 4 -> new AffineTransform(1, 0, 0, -1, 0, h);    // (x, h − y)        mirrored vertically
            case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0);     // (y, x)            transposed
            case 6 -> new AffineTransform(0, 1, -1, 0, h, 0);    // (h − y, x)        turned right
            case 7 -> new AffineTransform(0, -1, -1, 0, h, w);   // (h − y, w − x)    transverse
            case 8 -> new AffineTransform(0, -1, 1, 0, 0, w);    // (y, w − x)        turned left
            default -> new AffineTransform();
        };
    }

    private static void ecrireJpeg(BufferedImage image, Path cible) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (OutputStream os = Files.newOutputStream(cible);
             ImageOutputStream out = ImageIO.createImageOutputStream(os)) {
            writer.setOutput(out);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(QUALITE);
            param.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
    }
}
