import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
export default class EntryAbility extends UIAbility {
  onWindowStageCreate(stage: window.WindowStage): void {
    stage.getMainWindowSync().setWindowLayoutFullScreen(false).catch(() => {}).finally(() => stage.loadContent('pages/Index'));
  }
}
