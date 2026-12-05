package com.edudon.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Stores uploaded donation photos on disk.
 *
 * Only real raster images are accepted (checked by extension, declared content type
 * AND file signature), and files are saved under a random name so a user can never
 * choose the stored path or upload HTML/SVG that would be served from our origin.
 */
@Service
public class FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);
    private static final long MAX_SIZE_BYTES = 10L * 1024 * 1024;

    private static final Map<String, String> ALLOWED = Map.of(
        "jpg", "image/jpeg",
        "jpeg", "image/jpeg",
        "png", "image/png",
        "webp", "image/webp",
        "gif", "image/gif"
    );

    @Value("${UPLOADS_PATH:./uploads/}")
    private String uploadsBasePath;

    private final MiniatureService miniatureService;

    public FileStorageService(MiniatureService miniatureService) {
        this.miniatureService = miniatureService;
    }

    /** Throws 400 if the file is not an acceptable image. Does nothing for an empty/absent file. */
    public void validateImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return;
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Image trop volumineuse (max 10 Mo)");
        }
        String ext = extensionOf(file.getOriginalFilename());
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED.containsKey(ext) || !contentType.startsWith("image/") || contentType.contains("svg")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Format d'image non supporté (JPG, PNG, WEBP ou GIF uniquement)");
        }
        cleaned(file);
    }

    /** Validates and saves the image under uploads/{folder}/ and returns its public URL. */
    public String storeImage(MultipartFile file, String folder) {
        validateImage(file);
        ImageCleaner.Image image = cleaned(file);
        // Named after what the file really is, not after what it claims to be.
        String fileName = UUID.randomUUID() + "." + image.extension();
        try {
            Path dir = Paths.get(uploadsBasePath, folder).toAbsolutePath().normalize();
            Files.createDirectories(dir);
            Path target = dir.resolve(fileName).normalize();
            if (!target.startsWith(dir)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nom de fichier invalide");
            }
            Files.write(target, image.bytes());
            return "/uploads/" + folder + "/" + fileName;
        } catch (IOException e) {
            log.error("Failed to store upload: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur lors de l'enregistrement de la photo");
        }
    }

    /** Deletes a file previously returned by {@link #storeImage}; ignores anything outside the uploads folder. */
    public void deleteQuietly(String publicUrl) {
        if (publicUrl == null || !publicUrl.startsWith("/uploads/")) {
            return;
        }
        try {
            Path base = Paths.get(uploadsBasePath).toAbsolutePath().normalize();
            Path target = base.resolve(publicUrl.substring("/uploads/".length())).normalize();
            if (target.startsWith(base)) {
                Files.deleteIfExists(target);
                miniatureService.supprimer(base.relativize(target));   // its small copies go too
            }
        } catch (IOException | RuntimeException e) {
            log.warn("Failed to delete old photo {}: {}", publicUrl, e.getMessage());
        }
    }

    private static String extensionOf(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    }

    /** The picture without its metadata (GPS position…), or 400 when it is not a whole image. */
    private static ImageCleaner.Image cleaned(MultipartFile file) {
        try {
            return ImageCleaner.clean(file.getBytes()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le fichier n'est pas une image valide"));
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le fichier n'est pas une image valide");
        }
    }
}
