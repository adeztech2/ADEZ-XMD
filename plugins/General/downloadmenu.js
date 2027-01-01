// DOWNLOADER — rendered through the shared ADEZ XMD category-menu system.
import { makeCategoryMenu } from '../../lib/categoryMenu.js';

export default makeCategoryMenu({
  name: "downloadmenu",
  aliases: ["dlmenu"],
  description: "Displays only the Download/Media menu",
  dir: "Downloader",
  display: "DOWNLOADER",
  icon: "⬇️",
  tagline: "Downloads. Delivered.",
  usage: "Example: .ytmp3 <link> · .play <song> · .tikdl <link>",
  groups: [["APK & Apps",["apk"]],["Media Tools",["alldl","aio","douyin","fbdl","igdl","image","pinterest","ttimg","twtdl","upload","videy"]],["Music & Audio",["applemusic","play","shazam","soundcloud","spotify","tikaudio","ytmp3"]],["Video Tools",["bilibili","capcut","snackvideo","video","yt","ytmp4","yts"]]]
});
