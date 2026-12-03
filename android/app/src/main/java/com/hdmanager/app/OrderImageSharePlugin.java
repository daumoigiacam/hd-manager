
package com.hdmanager.app;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;

@CapacitorPlugin(name = "OrderImageShare")
public class OrderImageSharePlugin extends Plugin {
    @PluginMethod
    public void share(PluginCall call) {
        try {
            ArrayList<Uri> images = resolveImages(call.getArray("files"));
            Intent send = new Intent(Intent.ACTION_SEND_MULTIPLE);
            send.setType("image/png");
            send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, images);
            ClipData clips = new ClipData(call.getString("title", "Đơn đặt"), new String[]{"image/png"}, new ClipData.Item(images.get(0)));
            for (int i = 1; i < images.size(); i++) {
                clips.addItem(new ClipData.Item(images.get(i)));
            }
            send.setClipData(clips);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(send, call.getString("dialogTitle", "Chia sẻ đơn đặt"));
            chooser.setClipData(clips);
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().runOnUiThread(() -> {
                try {
                    getActivity().startActivity(chooser);
                    // This confirms the chooser opened with the entire set, before the
                    // user chooses an app or that app attempts to deliver the images.
                    call.resolve();
                } catch (RuntimeException error) {
                    call.reject("Không thể mở màn hình chia sẻ ảnh.", error);
                }
            });
        } catch (Exception error) {
            call.reject("Chưa chuẩn bị đủ ảnh để mở màn hình chia sẻ.", error);
        }
    }

    private ArrayList<Uri> resolveImages(JSArray files) throws IOException, org.json.JSONException {
        if (files == null || files.length() < 2) {
            throw new IllegalArgumentException("Expected a batch of images");
        }
        File cache = new File(getContext().getCacheDir(), "HDManagerShare").getCanonicalFile();
        String authority = getContext().getPackageName() + ".fileprovider";
        ArrayList<Uri> images = new ArrayList<>();
        HashSet<File> seen = new HashSet<>();
        for (int i = 0; i < files.length(); i++) {
            Uri location = Uri.parse(files.getString(i));
            String path = location.getPath();
            if (!"file".equals(location.getScheme()) || path == null) {
                throw new IllegalArgumentException("Invalid image location");
            }
            File image = new File(path).getCanonicalFile();
            if (!cache.equals(image.getParentFile()) || !image.getName().endsWith(".png")
                    || !image.isFile() || !image.canRead() || image.length() == 0 || !seen.add(image)) {
                throw new IOException("Image batch is incomplete");
            }
            images.add(FileProvider.getUriForFile(getContext(), authority, image));
        }
        return images;
    }
}
