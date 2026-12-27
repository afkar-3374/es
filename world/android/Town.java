package in.electrosparkzz.town;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.Build;
import android.webkit.*;
import android.widget.*;

public final class Town extends Activity {
  private static final String HOME="https://town.electrosparkzz.in/";
  private WebView town;
  // Only relay a coarse power hint to the trusted town. No temperature,
  // hardware ID, or sensor history is read or uploaded.
  private final Runnable heatCheck=new Runnable(){
    @Override public void run(){
      if(Build.VERSION.SDK_INT<29||town==null)return;
      String current=town.getUrl();
      if(current!=null&&trusted(Uri.parse(current))){
        int status=getSystemService(PowerManager.class).getCurrentThermalStatus();
        boolean limit=status>=PowerManager.THERMAL_STATUS_MODERATE;
        town.evaluateJavascript("window.dispatchEvent(new CustomEvent('zity-power',{detail:"+limit+"}))",null);
      }
      town.postDelayed(this,5000);
    }
  };
  private PermissionRequest audio;
  private ValueCallback<Uri[]> picker;
  private boolean trusted(Uri u) {
    return u != null && "https".equals(u.getScheme()) && "town.electrosparkzz.in".equals(u.getAuthority());
  }
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    town=new WebView(this);
    setContentView(town);
    if(Build.VERSION.SDK_INT>=35)town.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener(){
      @Override public android.view.WindowInsets onApplyWindowInsets(android.view.View v,android.view.WindowInsets insets){
        android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout());
        v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
        return insets;
      }
    });
    WebSettings s=town.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    town.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {
        Uri u=r.getUrl();
        if(!r.isForMainFrame()||trusted(u)) return false;
        if("https".equals(u.getScheme()) && r.hasGesture()) {
          Intent open=new Intent(Intent.ACTION_VIEW,u);
          try{startActivity(open);}catch(android.content.ActivityNotFoundException ignored){}
        }
        return true;
      }
      @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e) {
        if(!r.isForMainFrame())return;
        Button retry=new Button(Town.this);
        retry.setText("Town unavailable · Tap to reconnect");
        retry.setOnClickListener(v->{setContentView(town);town.loadUrl(HOME);});
        setContentView(retry);
      }
    });
    town.setWebChromeClient(new WebChromeClient(){
      @Override public void onPermissionRequest(PermissionRequest req) {
        if(!trusted(req.getOrigin())||audio!=null||!java.util.Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){
          req.deny();return;
        }
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==0) {
          req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});return;
        }
        audio=req;
        requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},1);
      }
      @Override public void onPermissionRequestCanceled(PermissionRequest r){if(audio==r)audio=null;}
      @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> result,FileChooserParams params){
        if(picker!=null||!trusted(Uri.parse(view.getUrl())))return false;
        Intent choose=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*");
        picker=result;
        try{startActivityForResult(choose,2);return true;}
        catch(android.content.ActivityNotFoundException e){picker=null;return false;}
      }
    });
    town.loadUrl(HOME);
  }
  @Override public void onActivityResult(int code,int status,Intent data){
    super.onActivityResult(code,status,data);
    if(code==2&&picker!=null){
      Uri uri=status==RESULT_OK&&data!=null?data.getData():null;
      boolean valid=uri!=null&&"content".equals(uri.getScheme())&&String.valueOf(getContentResolver().getType(uri)).startsWith("video/");
      picker.onReceiveValue(valid?new Uri[]{uri}:null);picker=null;
    }
  }
  @Override public void onRequestPermissionsResult(int code,String[] names,int[] result){
    super.onRequestPermissionsResult(code,names,result);
    if(code==1&&audio!=null){
      if(result.length>0&&result[0]==0)audio.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
      else audio.deny();
      audio=null;
    }
  }
  @Override public void onBackPressed(){if(town.canGoBack())town.goBack();else super.onBackPressed();}
  @Override public void onPause(){town.removeCallbacks(heatCheck);town.onPause();super.onPause();}
  @Override public void onResume(){super.onResume();town.onResume();town.post(heatCheck);}
  @Override public void onDestroy(){if(picker!=null)picker.onReceiveValue(null);town.destroy();super.onDestroy();}
}
