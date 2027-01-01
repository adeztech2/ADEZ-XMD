// Technology: curated practical info/tips. Query filters tips; no fake replies.
const DATA = {
 "aitools": [
  "ChatGPT/Gemini/Claude for writing and coding help; verify facts before trusting output.",
  "Perplexity for research with citations.",
  "NotebookLM to summarise your own documents.",
  "Whisper-based tools transcribe audio accurately.",
  "Use AI for first drafts, then edit in your own voice."
 ],
 "codingtip": [
  "Name variables by meaning, not type (userCount, not num1).",
  "Write the test or expected output before complex logic.",
  "Commit small, working changes often.",
  "Read error messages fully — the line number is gold.",
  "Refactor only after tests pass."
 ],
 "javascript": [
  "Use const by default, let when reassigning, avoid var.",
  "=== avoids type-coercion surprises.",
  "Array methods map/filter/reduce replace many loops.",
  "Async/await is syntax over Promises; always handle rejection.",
  "Optional chaining ?. prevents crashes on missing data."
 ],
 "python": [
  "List comprehensions: [x*x for x in range(10)].",
  "Use virtual environments per project (venv).",
  "f-strings: f'Hello {name}'.",
  "dict.get(key, default) avoids KeyError.",
  "Type hints help editors catch bugs early."
 ],
 "java": [
  "Java is statically typed and runs on the JVM.",
  "Use StringBuilder for repeated string concatenation.",
  "Records (Java 16+) make data classes concise.",
  "Always close resources with try-with-resources.",
  "equals() compares content; == compares references."
 ],
 "cpp": [
  "Prefer smart pointers (unique_ptr, shared_ptr) over raw new/delete.",
  "RAII ties resource cleanup to scope exit.",
  "Use const references to avoid copies in parameters.",
  "std::vector is the default container choice.",
  "Enable warnings: -Wall -Wextra."
 ],
 "html": [
  "Use semantic tags: header, main, article, footer.",
  "Every img needs alt text for accessibility.",
  "Labels must be linked to inputs with for/id.",
  "Viewport meta tag is essential for mobile.",
  "Validate markup to catch unclosed tags."
 ],
 "css": [
  "Flexbox for one-dimensional layout, Grid for two.",
  "Use rem units for scalable typography.",
  "CSS variables: :root { --brand: #7c3aed; }.",
  "Mobile-first media queries reduce overrides.",
  "Specificity: inline > id > class > element."
 ],
 "sql": [
  "SELECT columns, not *, in production queries.",
  "Indexes speed reads but slow writes.",
  "JOIN types: INNER, LEFT, RIGHT, FULL.",
  "Use parameterised queries to prevent SQL injection.",
  "GROUP BY with HAVING filters aggregates."
 ],
 "regexinfo": [
  "\\d digit, \\w word char, \\s whitespace.",
  "+ one or more, * zero or more, ? optional.",
  "^ start of string, $ end of string.",
  "Capture groups use parentheses ( ).",
  "Test patterns on regex101.com before shipping."
 ],
 "gitcmd": [
  "git status — see changes.",
  "git add . && git commit -m 'msg' — save a snapshot.",
  "git log --oneline — compact history.",
  "git branch -a — list branches.",
  "git stash — shelve work temporarily."
 ],
 "linuxcmd": [
  "ls -la list files with details.",
  "grep -rn 'text' . search recursively.",
  "chmod +x script.sh make executable.",
  "df -h disk space; free -h memory.",
  "Ctrl+C stops, Ctrl+Z suspends a process."
 ],
 "windowscmd": [
  "Win+E opens File Explorer; Win+D shows desktop.",
  "ipconfig shows network configuration.",
  "Ctrl+Shift+Esc opens Task Manager.",
  "winget installs apps from the command line.",
  "Win+V opens clipboard history (if enabled)."
 ],
 "androidtip": [
  "Long-press app icons for shortcuts and widgets.",
  "Use Digital Wellbeing to track screen time.",
  "Split screen: recents button, then app icon menu.",
  "Enable Find My Device before you need it.",
  "Clear cache (not data) to fix misbehaving apps."
 ],
 "iphonetip": [
  "Back-tap (Settings > Accessibility > Touch) triggers actions.",
  "Long-press spacebar to move the cursor precisely.",
  "Live Text copies text from photos.",
  "Focus modes silence apps by schedule.",
  "Swipe down with one finger from bottom edge for Reachability."
 ],
 "whatsapptip": [
  "Star important messages to find them later.",
  "Use disappearing messages for sensitive chats.",
  "WhatsApp Web: web.whatsapp.com mirrors your phone.",
  "Mute group notifications without leaving.",
  "Send documents up to 2GB via attachment > Document."
 ],
 "telegramtip": [
  "Saved Messages is your personal cloud notepad.",
  "Bots can automate polls, reminders and downloads.",
  "Use folders to organise chats.",
  "Secret chats are end-to-end encrypted and device-bound.",
  "Schedule messages by long-pressing send."
 ],
 "discordtip": [
  "Use threads to keep channels tidy.",
  "Slash commands: type / to discover bot features.",
  "Server folders group related servers.",
  "Enable 2FA for account security.",
  "Shift+click a channel to mark it read."
 ],
 "youtubetip": [
  "Press , and . to step frame by frame when paused.",
  "Use 'Save to Watch Later' instead of open tabs.",
  "Chapters in descriptions jump to sections.",
  "Download for offline on mobile with Premium.",
  "Speed controls help lectures: try 1.25x."
 ],
 "tiktoktip": [
  "Long-press a video to save or share quickly.",
  "Use trending sounds early for reach.",
  "Captions boost watch time and accessibility.",
  "Post consistently; analyse retention graphs.",
  "Duet/Stitch to respond to other creators."
 ],
 "instagramtip": [
  "Reels reach non-followers more than photos.",
  "Use Close Friends for private stories.",
  "Save posts into collections by topic.",
  "Alt text improves accessibility and discovery.",
  "Check Insights for best posting times."
 ],
 "facebooktip": [
  "Use lists to control who sees posts.",
  "Marketplace: meet in public, inspect before paying.",
  "Groups are great for local community help.",
  "Review tagged posts before they appear on your profile.",
  "Download your information in Settings for backup."
 ],
 "twittertip": [
  "Use lists to follow topics without noise.",
  "Alt text on images widens your audience.",
  "Bookmark threads to read later.",
  "Mute words to filter spoilers.",
  "Quote-post adds context vs plain repost."
 ],
 "googletip": [
  "site:example.com searches one site.",
  "'exact phrase' in quotes.",
  "-word excludes results.",
  "filetype:pdf finds documents.",
  "Use Google Lens to search by image."
 ],
 "exceltip": [
  "Ctrl+Arrow jumps to data edges.",
  "XLOOKUP replaces most VLOOKUP uses.",
  "Freeze panes keeps headers visible.",
  "PivotTables summarise without formulas.",
  "Alt+= inserts AutoSum."
 ],
 "wordtip": [
  "Styles keep headings consistent and build a TOC.",
  "Ctrl+Shift+V pastes without formatting (newer Word).",
  "Track Changes for collaborative edits.",
  "Navigation Pane (Ctrl+F) jumps between headings.",
  "Use sections for different page numbering."
 ],
 "powerpointtip": [
  "One idea per slide; big readable fonts.",
  "Use presenter view for notes and timer.",
  "Align objects with Arrange > Align.",
  "Compress media before emailing decks.",
  "Rehearse timings for auto-advance."
 ],
 "photoshoptip": [
  "Non-destructive editing: adjustment layers and masks.",
  "Ctrl+J duplicates a layer.",
  "Smart Objects preserve quality when scaling.",
  "Healing Brush removes blemishes naturally.",
  "Export for web: Ctrl+Shift+Alt+S (legacy) or Export As."
 ],
 "canvatip": [
  "Brand Kit keeps colours and fonts consistent.",
  "Magic Resize adapts designs to other sizes.",
  "Use frames to crop photos into shapes.",
  "Share view-only links for feedback.",
  "Templates are starting points — customise them."
 ],
 "figmatip": [
  "Auto Layout makes responsive components.",
  "Components + variants keep design systems consistent.",
  "Dev Mode shows spacing and CSS.",
  "Use frames, not groups, for screens.",
  "Comments resolve design questions in context."
 ],
 "vscodetip": [
  "Ctrl+P quick-open files; Ctrl+Shift+P command palette.",
  "Multi-cursor: Alt+click.",
  "Integrated terminal: Ctrl+`.",
  "Extensions: Prettier, ESLint, GitLens.",
  "Settings Sync carries setup across machines."
 ],
 "terminaltip": [
  "Tab completes file names and commands.",
  "Ctrl+R searches command history.",
  "!! repeats the last command (bash/zsh).",
  "Use aliases for frequent long commands.",
  "tmux/screen keep sessions alive after disconnect."
 ],
 "networktip": [
  "DNS translates names to IP addresses.",
  "5GHz Wi-Fi is faster, 2.4GHz reaches farther.",
  "Restart router monthly to clear glitches.",
  "Ethernet beats Wi-Fi for latency.",
  "VPNs encrypt traffic on public Wi-Fi."
 ],
 "securitytip": [
  "Use unique passwords + a password manager.",
  "Enable two-factor authentication everywhere.",
  "Phishing: check sender domain before clicking.",
  "Keep software updated; patches fix holes.",
  "Back up important files in two places."
 ],
 "passwordtip": [
  "Length beats complexity: use passphrases.",
  "Never reuse passwords across sites.",
  "A manager generates and stores strong ones.",
  "Change passwords after any breach notice.",
  "Avoid personal info like birthdays."
 ],
 "backuptip": [
  "3-2-1 rule: 3 copies, 2 media, 1 offsite.",
  "Automate backups; manual ones get forgotten.",
  "Test restores — untested backups may fail.",
  "Cloud + external drive is a solid combo.",
  "Version history protects against ransomware."
 ],
 "cloudinfo": [
  "IaaS = virtual machines; PaaS = managed platforms; SaaS = finished apps.",
  "Object storage (S3) suits files; block storage suits databases.",
  "Regions reduce latency; choose near users.",
  "Watch egress costs when moving data out.",
  "Infrastructure as code makes setups repeatable."
 ],
 "serverinfo": [
  "A server provides services to clients over a network.",
  "Uptime, latency and throughput measure performance.",
  "Reverse proxies (Nginx) route and cache requests.",
  "Logs are the first place to debug failures.",
  "Scale vertically (bigger) or horizontally (more)."
 ],
 "databaseinfo": [
  "Relational DBs use tables and SQL; NoSQL suits flexible documents.",
  "Primary keys uniquely identify rows.",
  "Normalisation reduces duplicate data.",
  "Transactions keep multi-step changes atomic (ACID).",
  "Back up before schema migrations."
 ],
 "apiinfo": [
  "REST APIs use HTTP verbs: GET, POST, PUT, DELETE.",
  "Status codes: 200 OK, 404 not found, 500 server error.",
  "API keys identify callers; keep them secret.",
  "Rate limits protect services from abuse.",
  "JSON is the common data format."
 ],
 "frameworkinfo": [
  "React/Vue/Angular build web UIs from components.",
  "Express (Node), Django (Python), Laravel (PHP) build backends.",
  "Frameworks enforce structure; libraries you call as needed.",
  "Choose based on team skills and ecosystem.",
  "Keep dependencies updated for security."
 ],
 "libraryinfo": [
  "Libraries are reusable code you import.",
  "Check licence, maintenance and size before adopting.",
  "Pin versions to avoid surprise breakage.",
  "Read the changelog before major upgrades.",
  "Prefer standard library when it suffices."
 ],
 "algorithm": [
  "An algorithm is a step-by-step procedure to solve a problem.",
  "Binary search halves the search space each step: O(log n).",
  "Sorting enables faster searching and grouping.",
  "Greedy algorithms take the best local choice.",
  "Dynamic programming reuses subproblem answers."
 ],
 "datastructure": [
  "Arrays: fast index access. Linked lists: fast insert/delete.",
  "Hash maps give average O(1) lookup.",
  "Stacks are LIFO; queues are FIFO.",
  "Trees model hierarchies; graphs model networks.",
  "Heaps efficiently give min/max."
 ],
 "complexity": [
  "Big O describes growth as input grows.",
  "O(1) constant, O(log n) logarithmic, O(n) linear.",
  "O(n log n) typical for good sorting.",
  "O(n²) nested loops get slow quickly.",
  "Space complexity counts extra memory."
 ],
 "sorting": [
  "Quicksort: average O(n log n), in-place.",
  "Mergesort: stable, O(n log n), extra memory.",
  "Built-in sort is usually TimSort or introsort.",
  "Bubble sort is simple but O(n²).",
  "Counting sort works for small integer ranges."
 ],
 "searching": [
  "Linear search O(n) works on unsorted data.",
  "Binary search needs sorted data, O(log n).",
  "Hash lookup is average O(1).",
  "Breadth-first search finds shortest paths in unweighted graphs.",
  "Depth-first search explores deep first."
 ],
 "recursion": [
  "Every recursion needs a base case to stop.",
  "Factorial: n! = n × (n-1)!.",
  "Deep recursion can overflow the call stack.",
  "Tail recursion can be optimised by some languages.",
  "Divide and conquer is recursion's superpower."
 ],
 "oop": [
  "Encapsulation hides internal state.",
  "Inheritance reuses and extends behaviour.",
  "Polymorphism: same interface, different implementations.",
  "Abstraction exposes only what's needed.",
  "Favour composition over deep inheritance trees."
 ],
 "functional": [
  "Pure functions: same input, same output, no side effects.",
  "Immutability avoids accidental mutation bugs.",
  "map/filter/reduce transform collections.",
  "Higher-order functions take or return functions.",
  "Currying turns multi-arg functions into chains."
 ]
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export default Object.entries(DATA).map(([name, items]) => ({
  name, category: 'Technology', permission: 'user', description: name + ' tips/info',
  async execute({ query, reply }) {
    const q = (query || '').toLowerCase();
    const match = q ? items.filter(i => i.toLowerCase().includes(q)) : items;
    const chosen = pick(match.length ? match : items);
    await reply(`💡 *${name}*\n${chosen}${q && !match.length ? '\n(No tip matched your query; showing a general tip.)' : ''}`);
  },
}));
