import { webview } from '@kit.ArkWeb';
import { picker } from '@kit.CoreFileKit';
import { common } from '@kit.AbilityKit';
import { NativeBridge } from '../platform/NativeBridge';
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge: NativeBridge = new NativeBridge(this.controller);
  aboutToDisappear(): void { this.bridge.close(); }
  build() {
    Column() {
      Web({ src: $rawfile('web/tablet.html'), controller: this.controller })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .databaseAccess(true)
        .fileAccess(true)
        .javaScriptProxy({ object: this.bridge, name: 'LanCarbonNative', methodList: ['invoke'], controller: this.controller })
        .onOverrideUrlLoading((request: WebResourceRequest) => !request.getRequestUrl().startsWith('resource://rawfile/web/'))
        .onShowFileSelector((event) => {
          if (!event) return false;
          const select = new picker.DocumentViewPicker(getContext(this) as common.UIAbilityContext);
          select.select({ maxSelectNumber: 1 }).then((uris: string[]) => event.result.handleFileList(uris)).catch(() => event.result.handleFileList([]));
          return true;
        })
        .width('100%').height('100%')
    }.width('100%').height('100%')
  }
}
