package com.edudon.service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Optional;
import java.util.Set;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

/**
 * Keeps the picture and drops everything else: GPS position, phone model, comments, hidden
 * thumbnails, and anything appended after the image. Photos are public, so where they were
 * taken (often someone's home) must never travel with them. The only thing kept from EXIF
 * is which way up the photo is. Nothing is re-compressed, so quality is untouched.
 */
final class ImageCleaner {

    record Image(String extension, byte[] bytes) {}

    private static final long MAX_PIXELS = 60_000_000L;
    private static final int MAX_SIDE = 16_000;
    private static final Set<String> PNG_KEPT = Set.of("IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT");

    private ImageCleaner() {}

    /** Empty when the bytes are not a complete, reasonable image of a supported format. */
    static Optional<Image> clean(byte[] in) {
        try {
            Image out = null;
            if (starts(in, 0, 0xFF, 0xD8, 0xFF)) out = new Image("jpg", jpeg(in));
            else if (starts(in, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) out = new Image("png", png(in));
            else if (starts(in, 0, 'G', 'I', 'F', '8')) out = new Image("gif", gif(in));
            else if (starts(in, 0, 'R', 'I', 'F', 'F') && starts(in, 8, 'W', 'E', 'B', 'P')) return Optional.of(new Image("webp", webp(in)));
            return out != null && readable(out.bytes) ? Optional.of(out) : Optional.empty();
        } catch (IOException | RuntimeException e) {   // cut short or malformed
            return Optional.empty();
        }
    }

    /** Reads the size first, so a tiny file cannot unfold into a gigantic picture, then one row of pixels. */
    private static boolean readable(byte[] b) throws IOException {
        try (ImageInputStream s = ImageIO.createImageInputStream(new ByteArrayInputStream(b))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(s);
            if (!readers.hasNext()) return false;
            ImageReader r = readers.next();
            try {
                r.setInput(s, false, true);
                return sane(r.getWidth(0), r.getHeight(0));
            } finally {
                r.dispose();
            }
        }
    }

    private static boolean sane(long w, long h) {
        return w > 0 && h > 0 && w <= MAX_SIDE && h <= MAX_SIDE && w * h <= MAX_PIXELS;
    }

    // ── JPEG ─────────────────────────────────────────────────────────────────

    private static byte[] jpeg(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        out.write(0xFF);
        out.write(0xD8);
        int orientation = 1;
        boolean orientationWritten = false, scan = false;
        int i = 2;
        while (true) {
            if (u8(in, i) != 0xFF) throw new IllegalArgumentException("marker expected");
            while (u8(in, i + 1) == 0xFF) i++;   // fill bytes
            int marker = u8(in, i + 1);
            if (marker == 0xD9) {                // end of image: whatever follows is dropped
                if (!scan) throw new IllegalArgumentException("no picture");
                out.write(0xFF);
                out.write(0xD9);
                return out.toByteArray();
            }
            int len = u16(in, i + 2);
            if (len < 2 || i + 2 + len > in.length) throw new IllegalArgumentException("cut segment");
            boolean app = marker >= 0xE0 && marker <= 0xEF;
            if (marker == 0xE1 && text(in, i + 4, "Exif\0\0")) orientation = orientation(in, i + 10, i + 2 + len);
            boolean keep = !app && marker != 0xFE
                || marker == 0xE0 && text(in, i + 4, "JFIF\0")
                || marker == 0xE2 && text(in, i + 4, "ICC_PROFILE\0")
                || marker == 0xEE && text(in, i + 4, "Adobe");
            if (!app && !orientationWritten) {
                orientationWritten = true;
                if (orientation > 1) out.writeBytes(exif(orientation));
            }
            if (keep) out.write(in, i, 2 + len);
            i += 2 + len;
            if (marker == 0xDA) {                // compressed data up to the next real marker
                scan = true;
                int start = i;
                while (!(u8(in, i) == 0xFF && u8(in, i + 1) != 0 && (u8(in, i + 1) < 0xD0 || u8(in, i + 1) > 0xD7) && u8(in, i + 1) != 0xFF)) i++;
                out.write(in, start, i - start);
            }
        }
    }

    /** EXIF orientation (1–8) of a JPEG, read from its header only; 1 when absent or not a JPEG. */
    static int orientationOf(byte[] in) {
        try {
            if (u8(in, 0) != 0xFF || u8(in, 1) != 0xD8) return 1;
            int i = 2;
            while (i + 4 <= in.length && u8(in, i) == 0xFF) {
                while (u8(in, i + 1) == 0xFF) i++;
                int marker = u8(in, i + 1);
                if (marker == 0xDA || marker == 0xD9) return 1;   // the picture starts: no EXIF before it
                int len = u16(in, i + 2);
                if (len < 2 || i + 2 + len > in.length) return 1;
                if (marker == 0xE1 && text(in, i + 4, "Exif\0\0")) return orientation(in, i + 10, i + 2 + len);
                i += 2 + len;
            }
        } catch (RuntimeException e) {
            // A header we cannot read: show the picture as stored.
        }
        return 1;
    }

    /** Orientation (1–8) from a TIFF block, 1 when absent. */
    private static int orientation(byte[] b, int tiff, int end) {
        try {
            ByteBuffer t = ByteBuffer.wrap(b, tiff, end - tiff).slice();
            t.order(b[tiff] == 'I' ? ByteOrder.LITTLE_ENDIAN : ByteOrder.BIG_ENDIAN);
            int ifd = t.getInt(4);
            for (int n = t.getShort(ifd) & 0xFFFF, k = 0; k < n; k++) {
                int e = ifd + 2 + 12 * k;
                if ((t.getShort(e) & 0xFFFF) == 0x0112) {
                    int v = t.getShort(e + 8) & 0xFFFF;
                    return v >= 1 && v <= 8 ? v : 1;
                }
            }
        } catch (RuntimeException ignored) {
            // damaged EXIF: shown as stored
        }
        return 1;
    }

    /** An EXIF segment that says nothing but the orientation. */
    static byte[] exif(int orientation) {
        ByteBuffer b = ByteBuffer.allocate(36);
        b.putShort((short) 0xFFE1).putShort((short) 34).put("Exif\0\0".getBytes(StandardCharsets.ISO_8859_1));
        b.put((byte) 'M').put((byte) 'M').putShort((short) 42).putInt(8).putShort((short) 1);
        b.putShort((short) 0x0112).putShort((short) 3).putInt(1).putShort((short) orientation).putShort((short) 0).putInt(0);
        return b.array();
    }

    // ── PNG ──────────────────────────────────────────────────────────────────

    private static byte[] png(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        out.write(in, 0, 8);
        for (int i = 8; ; ) {
            int len = ByteBuffer.wrap(in, i, 4).getInt();
            if (len < 0 || i + 12L + len > in.length) throw new IllegalArgumentException("cut chunk");
            String type = new String(in, i + 4, 4, StandardCharsets.ISO_8859_1);
            if (PNG_KEPT.contains(type)) out.write(in, i, 12 + len);
            i += 12 + len;
            if (type.equals("IEND")) return out.toByteArray();
        }
    }

    // ── GIF ──────────────────────────────────────────────────────────────────

    private static byte[] gif(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        int i = 13 + ((in[10] & 0x80) != 0 ? 3 << ((in[10] & 7) + 1) : 0);
        out.write(in, 0, i);
        boolean frame = false;
        while (true) {
            int start = i, kind = u8(in, i);
            boolean keep = true;
            if (kind == 0x3B) {
                if (!frame) throw new IllegalArgumentException("no picture");
                out.write(0x3B);
                return out.toByteArray();
            } else if (kind == 0x21) {
                int label = u8(in, i + 1);
                keep = label == 0xF9 || label == 0xFF && text(in, i + 3, "NETSCAPE2.0");   // timing and looping
                i += 2;
            } else if (kind == 0x2C) {
                frame = true;
                i += 10 + ((in[i + 9] & 0x80) != 0 ? 3 << ((in[i + 9] & 7) + 1) : 0) + 1;
            } else {
                throw new IllegalArgumentException("unknown block");
            }
            while (u8(in, i) != 0) i += u8(in, i) + 1;
            i++;
            if (keep) out.write(in, start, i - start);
        }
    }

    // ── WebP ─────────────────────────────────────────────────────────────────

    private static byte[] webp(byte[] in) {
        ByteBuffer b = ByteBuffer.wrap(in).order(ByteOrder.LITTLE_ENDIAN);
        long end = 8 + (b.getInt(4) & 0xFFFFFFFFL);
        if (end > in.length) throw new IllegalArgumentException("cut file");
        ByteArrayOutputStream body = new ByteArrayOutputStream(in.length);
        boolean picture = false;
        for (int i = 12; i + 8 <= end; ) {
            String type = new String(in, i, 4, StandardCharsets.ISO_8859_1);
            long len = b.getInt(i + 4) & 0xFFFFFFFFL, full = 8 + len + (len & 1);
            if (i + 8 + len > end) throw new IllegalArgumentException("cut chunk");
            byte[] chunk = java.util.Arrays.copyOfRange(in, i, (int) (i + full));   // pads a missing last byte
            switch (type) {
                case "VP8X" -> {
                    chunk[8] &= ~0x0C;   // "has EXIF", "has XMP"
                    if (!sane(1 + u24(chunk, 12), 1 + u24(chunk, 15))) throw new IllegalArgumentException("size");
                    body.writeBytes(chunk);
                }
                case "VP8 " -> {
                    if (!starts(chunk, 11, 0x9D, 0x01, 0x2A)
                        || !sane((u8(chunk, 14) | u8(chunk, 15) << 8) & 0x3FFF, (u8(chunk, 16) | u8(chunk, 17) << 8) & 0x3FFF)) {
                        throw new IllegalArgumentException("picture");
                    }
                    picture = true;
                    body.writeBytes(chunk);
                }
                case "VP8L" -> {
                    if (u8(chunk, 8) != 0x2F) throw new IllegalArgumentException("picture");
                    int bits = ByteBuffer.wrap(chunk).order(ByteOrder.LITTLE_ENDIAN).getInt(9);
                    if (!sane((bits & 0x3FFF) + 1, (bits >> 14 & 0x3FFF) + 1)) throw new IllegalArgumentException("size");
                    picture = true;
                    body.writeBytes(chunk);
                }
                case "ANMF" -> {
                    picture = true;
                    body.writeBytes(chunk);
                }
                case "ALPH", "ANIM", "ICCP" -> body.writeBytes(chunk);
                default -> { }           // EXIF, XMP and unknown chunks
            }
            i += (int) full;
        }
        if (!picture) throw new IllegalArgumentException("no picture");
        ByteBuffer out = ByteBuffer.allocate(12 + body.size()).order(ByteOrder.LITTLE_ENDIAN);
        out.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(4 + body.size()).put("WEBP".getBytes(StandardCharsets.ISO_8859_1)).put(body.toByteArray());
        return out.array();
    }

    // ── Bytes (reading past the end throws, which rejects the file) ──────────

    private static int u8(byte[] b, int i) { return b[i] & 0xFF; }
    private static int u16(byte[] b, int i) { return u8(b, i) << 8 | u8(b, i + 1); }
    private static int u24(byte[] b, int i) { return u8(b, i) | u8(b, i + 1) << 8 | u8(b, i + 2) << 16; }

    private static boolean starts(byte[] b, int at, int... values) {
        if (b.length < at + values.length) return false;
        for (int k = 0; k < values.length; k++) if (u8(b, at + k) != values[k]) return false;
        return true;
    }

    private static boolean text(byte[] b, int at, String s) {
        return starts(b, at, s.chars().toArray());
    }
}
