// EFFECTS — rendered through the shared ADEZ XMD category-menu system.
import { makeCategoryMenu } from '../../lib/categoryMenu.js';

export default makeCategoryMenu({
  name: "effectsmenu",
  aliases: ["effectlist","fxmenu","texteffects"],
  description: "Displays all text effect commands",
  dir: null,
  display: "EFFECTS",
  icon: "✨",
  usage: "Use: .<effect> <your text>",
  fixedCommands: ["glossysilver","glitchtext","advancedglow","neonglitch","gradienttext","glowingtext","luxurygold","multicolored","galaxytext","makingneon","writetext","underwater","pixelglitch","summerbeach","papercut","cloudtext","gradientlogo","galaxylogo","colorfulneon","greenneon","1917text","texteffect","lighteffect","bearlogo","typography","hackerneon","blackpinklogo","blackpinkstyle","erasertext","cartoonstyle"]
});
