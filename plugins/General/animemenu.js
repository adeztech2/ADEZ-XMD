// ANIME MENU — rendered through the shared ADEZ XMD category-menu system.
import { makeCategoryMenu } from '../../lib/categoryMenu.js';

export default makeCategoryMenu({
  name: "animemenu",
  aliases: ["animmenu","animelist"],
  description: "Displays the Anime commands menu",
  dir: "Anime",
  display: "ANIME MENU",
  icon: "🎌"
});
