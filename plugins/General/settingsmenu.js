// SETTINGS — rendered through the shared ADEZ XMD category-menu system.
import { makeCategoryMenu } from '../../lib/categoryMenu.js';

export default makeCategoryMenu({
  name: "settingsmenu",
  aliases: ["setmenu"],
  description: "Displays only the Settings menu",
  dir: "Settings",
  display: "SETTINGS",
  icon: "⚙️"
});
