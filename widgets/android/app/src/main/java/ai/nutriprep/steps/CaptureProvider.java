package ai.nutriprep.steps;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

// Only the selected camera gets a temporary grant for a single random JPEG.
public final class CaptureProvider extends ContentProvider {
    static final String AUTHORITY = "ai.nutriprep.steps.camera";
    static File directory(Context c) {
        return new File(c.getCacheDir(), "camera");
    }
    static void clear(Context c) {
        File[] entries = directory(c).listFiles();
        if (entries != null) for (File f : entries) f.delete();
    }
    static Uri create(Context c) throws IOException {
        directory(c).mkdirs();
        clear(c);
        File image = File.createTempFile("capture", ".jpg", directory(c));
        return Uri.parse("content://" + AUTHORITY + "/" + image.getName());
    }
    private File check(Uri uri) {
        String name = uri.getLastPathSegment();
        if (!AUTHORITY.equals(uri.getAuthority()) || name == null ||
            !name.matches("capture[0-9]+[.]jpg") || uri.getPathSegments().size() != 1)
            throw new IllegalArgumentException();
        return new File(directory(getContext()),name);
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { check(uri); return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        File f = check(uri);
        if (!f.isFile()) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String order) {
        File f = check(uri);
        String[] cols = projection == null ? new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE} : projection;
        MatrixCursor result = new MatrixCursor(cols);
        MatrixCursor.RowBuilder row = result.newRow();
        for (String name : cols) {
            if (OpenableColumns.DISPLAY_NAME.equals(name)) row.add(f.getName());
            else if (OpenableColumns.SIZE.equals(name)) row.add(f.length());
            else row.add(null);
        }
        return result;
    }
    @Override public Uri insert(Uri u,ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u,String s,String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u,ContentValues v,String s,String[] a) { throw new UnsupportedOperationException(); }
}
