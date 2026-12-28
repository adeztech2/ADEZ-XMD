// REACTIONS — rendered through the shared ADEZ XMD category-menu system.
import { makeCategoryMenu } from '../../lib/categoryMenu.js';

export default makeCategoryMenu({
  name: "reactionsmenu",
  aliases: ["reactmenu","reactionlist"],
  description: "Displays the reactions commands menu",
  dir: "Reactions",
  display: "REACTIONS",
  icon: "🎭"
});
