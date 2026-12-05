package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.Optional;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;

class MiniatureServiceTest {

    @TempDir
    Path uploads;
    private MiniatureService service;

    @BeforeEach
    void setUp() throws IOException {
        Files.createDirectories(uploads.resolve("dons"));
        service = new MiniatureService(uploads.toString());
    }

    /** A w × h picture: left half red, right half blue, as stored in the file. */
    private static byte[] jpeg(int w, int h, int orientation) throws IOException {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.RED);
        g.fillRect(0, 0, w / 2, h);
        g.setColor(Color.BLUE);
        g.fillRect(w / 2, 0, w - w / 2, h);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "jpeg", out);
        byte[] plain = out.toByteArray();
        if (orientation == 1) return plain;
        // SOI, then the orientation-only EXIF segment, then the rest of the file.
        ByteArrayOutputStream withExif = new ByteArrayOutputStream();
        withExif.write(plain, 0, 2);
        withExif.write(ImageCleaner.exif(orientation));
        withExif.write(plain, 2, plain.length - 2);
        return withExif.toByteArray();
    }

    private String save(String name, byte[] bytes) throws IOException {
        Files.write(uploads.resolve("dons").resolve(name), bytes);
        return "/uploads/dons/" + name;
    }

    private static boolean reddish(int rgb) { return ((rgb >> 16) & 0xFF) > 180 && (rgb & 0xFF) < 90; }
    private static boolean bluish(int rgb) { return (rgb & 0xFF) > 180 && ((rgb >> 16) & 0xFF) < 90; }

    @Test
    void makesASmallJpegAtTheRequestedWidth() throws IOException {
        String src = save("a.jpg", jpeg(2000, 1000, 1));

        Path copy = service.miniature(src, 400).orElseThrow();

        BufferedImage img = ImageIO.read(copy.toFile());
        assertEquals(400, img.getWidth());
        assertEquals(200, img.getHeight());
        assertTrue(reddish(img.getRGB(50, 100)) && bluish(img.getRGB(350, 100)), "same picture, smaller");
        assertTrue(Files.size(copy) < Files.size(uploads.resolve("dons/a.jpg")));
    }

    @Test
    void aPhotoTakenSidewaysComesOutUpright() throws IOException {
        // Stored 1000 × 500, EXIF 6 ("turned right"): people see it 500 wide, 1000 tall,
        // with the stored left half (red) at the top.
        String src = save("phone.jpg", jpeg(1000, 500, 6));

        BufferedImage img = ImageIO.read(service.miniature(src, 200).orElseThrow().toFile());

        assertEquals(200, img.getWidth());
        assertEquals(400, img.getHeight());
        assertTrue(reddish(img.getRGB(100, 60)), "top is red");
        assertTrue(bluish(img.getRGB(100, 340)), "bottom is blue");
    }

    @Test
    void everyOrientationKeepsTheStoredCornerWhereItIsSeen() {
        int w = 40, h = 20;
        // Where the stored top-left corner is seen, for orientations 1 to 8 (EXIF specification).
        double[][] expected = { {0, 0}, {w, 0}, {w, h}, {0, h}, {0, 0}, {h, 0}, {h, w}, {0, w} };
        for (int o = 1; o <= 8; o++) {
            var p = MiniatureService.orienter(o, w, h).transform(new java.awt.geom.Point2D.Double(0, 0), null);
            assertEquals(expected[o - 1][0], p.getX(), 1e-9, "orientation " + o + " x");
            assertEquals(expected[o - 1][1], p.getY(), 1e-9, "orientation " + o + " y");
        }
    }

    @Test
    void aSmallPhotoIsServedAsItIs() throws IOException {
        String src = save("small.jpg", jpeg(300, 200, 1));
        assertEquals(Optional.empty(), service.miniature(src, 400));
    }

    /** A photo-like PNG (every pixel different), the kind that is heavy as PNG. */
    private static byte[] noisyPng(int w, int h) throws IOException {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        java.util.Random r = new java.util.Random(7);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) img.setRGB(x, y, (x * 3 + r.nextInt(40)) << 16 | (y * 2 + r.nextInt(40)) << 8 | r.nextInt(255));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    @Test
    void aNarrowPngStillGetsALighterJpegAtItsOwnSize() throws IOException {
        String src = save("screenshot.png", noisyPng(600, 400));

        Path copy = service.miniature(src, 800).orElseThrow();

        BufferedImage img = ImageIO.read(copy.toFile());
        assertEquals(600, img.getWidth(), "never enlarged");
        assertTrue(Files.size(copy) < Files.size(uploads.resolve("dons/screenshot.png")) / 2);
    }

    @Test
    void neverServesACopyHeavierThanTheOriginal() throws IOException {
        // A flat two-colour PNG is tiny; a JPEG of it would not be smaller.
        BufferedImage img = new BufferedImage(600, 400, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        String src = save("flat.png", out.toByteArray());

        assertEquals(Optional.empty(), service.miniature(src, 800));
        assertFalse(Files.exists(MiniatureService.chemin(uploads.toAbsolutePath().normalize(), Path.of("dons", "flat.png"), 800)));
    }

    @Test
    void aFormatWeCannotReadFallsBackToTheOriginal() throws IOException {
        String src = save("x.webp", "RIFF0000WEBPVP8 not really".getBytes());
        assertEquals(Optional.empty(), service.miniature(src, 400));
    }

    @Test
    void theCopyIsMadeOnceThenReused() throws IOException {
        String src = save("b.jpg", jpeg(1200, 800, 1));
        Path first = service.miniature(src, 400).orElseThrow();
        FileTime made = Files.getLastModifiedTime(first);
        Files.setLastModifiedTime(uploads.resolve("dons/b.jpg"), FileTime.fromMillis(made.toMillis() - 60_000));

        Path second = service.miniature(src, 400).orElseThrow();
        assertEquals(first, second);
        assertEquals(made, Files.getLastModifiedTime(second));
    }

    @Test
    void deletingAPhotoRemovesItsCopies() throws IOException {
        String src = save("c.jpg", jpeg(2000, 1000, 1));
        Path small = service.miniature(src, 200).orElseThrow();
        Path large = service.miniature(src, 800).orElseThrow();

        service.supprimer(Path.of("dons", "c.jpg"));

        assertFalse(Files.exists(small));
        assertFalse(Files.exists(large));
    }

    @Test
    void onlyUploadedPhotosAndKnownWidths() throws IOException {
        save("d.jpg", jpeg(1000, 500, 1));
        Files.writeString(uploads.resolve("secret.txt"), "no");
        assertThrows(ResponseStatusException.class, () -> service.miniature("/uploads/dons/d.jpg", 333));
        assertThrows(ResponseStatusException.class, () -> service.miniature("/uploads/../secret.txt", 400));
        assertThrows(ResponseStatusException.class, () -> service.miniature("/uploads/dons/../../x.jpg", 400));
        assertThrows(ResponseStatusException.class, () -> service.miniature("/etc/passwd", 400));
        assertThrows(ResponseStatusException.class, () -> service.miniature("/uploads/dons/missing.jpg", 400));
        assertThrows(ResponseStatusException.class, () -> service.miniature("/uploads/.miniatures/w400/dons/d.jpg.jpg", 400));
    }
}
