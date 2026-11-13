import { webview } from '@kit.ArkWeb';
import { picker } from '@kit.CoreFileKit';
import { common } from '@kit.AbilityKit';
import { NativeBridge } from '../platform/NativeBridge';
@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();
  private bridge: NativeBridge = new NativeBridge(this.controller, () => getContext(this) as common.UIAbilityContext);
  aboutToDisappear(): void { this.bridge.close(); }
  private localResource(url: string): WebResourceResponse {
    const response = new WebResourceResponse();
    response.setResponseData('');
    response.setResponseCode(403);
    response.setReasonMessage('Forbidden');
    const origin = 'https://lancarbon.invalid/';
    if (!url.startsWith(origin)) return response;
    const path = url.substring(origin.length).split('?')[0];
    // Serve only packaged web assets. Never fall through to the network or expose sandbox files.
    if (!/^[a-zA-Z0-9_./-]+$/.test(path) || path.split('/').some((part: string) => part === '..' || part === '.')) return response;
    if (path !== 'tablet.html' && !path.startsWith('assets/') && !path.startsWith('pdfjs/')) return response;
    let mime = 'application/octet-stream';
    if (path.endsWith('.html')) mime = 'text/html';
    else if (path.endsWith('.js') || path.endsWith('.mjs')) mime = 'text/javascript';
    else if (path.endsWith('.css')) mime = 'text/css';
    else if (path.endsWith('.wasm')) mime = 'application/wasm';
    else if (path.endsWith('.woff2')) mime = 'font/woff2';
    else if (path.endsWith('.woff')) mime = 'font/woff';
    else if (path.endsWith('.ttf')) mime = 'font/ttf';
    else if (path.endsWith('.svg')) mime = 'image/svg+xml';
    else if (path.endsWith('.png')) mime = 'image/png';
    response.setResponseData($rawfile('web/' + path));
    response.setResponseMimeType(mime);
    response.setResponseEncoding('utf-8');
    response.setResponseCode(200);
    response.setReasonMessage('OK');
    response.setResponseIsReady(true);
    return response;
  }
  build() {
    Column() {
      Web({ src: 'https://lancarbon.invalid/tablet.html', controller: this.controller })
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .databaseAccess(true)
        .fileAccess(true)
        .javaScriptProxy({ object: this.bridge, name: 'LanCarbonNative', methodList: ['invoke', 'hasWorkspace', 'setWritingFocus'], controller: this.controller })
        .onKeyPreIme((event: KeyEvent) => this.bridge.handleWritingKey(event))
        .onInterceptRequest((event) => this.localResource(event ? event.request.getRequestUrl() : ''))
        .onOverrideUrlLoading((request: WebResourceRequest) => !request.getRequestUrl().startsWith('https://lancarbon.invalid/'))
        .onShowFileSelector((event) => {
          if (!event) return false;
          const select = new picker.DocumentViewPicker(getContext(this) as common.UIAbilityContext);
          select.select({ maxSelectNumber: 1 }).then((uris: string[]) => event.result.handleFileList(uris)).catch(() => event.result.handleFileList([]));
          return true;
        })
        .onDrop((event: DragEvent) => this.bridge.handleDrop(event))
        .width('100%').height('100%')
    }.width('100%').height('100%')
  }
}
