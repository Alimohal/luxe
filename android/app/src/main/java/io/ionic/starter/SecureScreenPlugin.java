package io.ionic.starter;

import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Android-only hard screenshot/screen-recording block (FLAG_SECURE is a
// window-level flag - while it's set, the *entire* app window can't be
// captured, not just the screen that requested it; there is no per-screen
// scoping in a single-Activity Capacitor app). Toggled on while any chat
// thread is open and off when it closes - see ChatThreadComponent. No iOS
// or web equivalent exists, so this plugin is Android-only by design.
@CapacitorPlugin(name = "SecureScreen")
public class SecureScreenPlugin extends Plugin {

  @PluginMethod
  public void enable(PluginCall call) {
    getActivity().runOnUiThread(() ->
      getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    );
    call.resolve();
  }

  @PluginMethod
  public void disable(PluginCall call) {
    getActivity().runOnUiThread(() ->
      getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    );
    call.resolve();
  }
}
