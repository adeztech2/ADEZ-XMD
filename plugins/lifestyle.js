// Lifestyle: curated practical info/tips. Query filters tips; no fake replies.
const DATA = {
 "fashiontip": [
  "Fit matters more than brand; tailor key pieces.",
  "Build outfits around neutral basics, add one accent.",
  "Invest in shoes and outerwear you wear daily.",
  "Steam clothes to look instantly sharper.",
  "Know your colours: warm vs cool undertones."
 ],
 "hairstyle": [
  "Match style to face shape and hair texture.",
  "Regular trims prevent split ends.",
  "Heat protectant before styling tools.",
  "Don't wash daily if hair is dry; use dry shampoo.",
  "Bring a photo to your barber/salon."
 ],
 "skincare": [
  "Cleanser, moisturiser, sunscreen — the core three.",
  "SPF 30+ daily prevents most premature ageing.",
  "Introduce one active at a time (e.g. retinol).",
  "Patch-test new products.",
  "Sleep and water show on skin."
 ],
 "makeup": [
  "Prep skin first; makeup sits better hydrated.",
  "Match foundation to jawline in daylight.",
  "Blend edges; harsh lines age the look.",
  "Waterproof mascara for long days.",
  "Remove makeup before bed, always."
 ],
 "perfume": [
  "Apply to pulse points: wrists, neck, behind ears.",
  "Don't rub wrists — it crushes top notes.",
  "Citrus for day, woody/spicy for evening.",
  "Store away from heat and sunlight.",
  "Test on skin; paper strips mislead."
 ],
 "outfit": [
  "Smart casual: blazer, plain tee, chinos, clean sneakers.",
  "Monochrome outfits look taller and polished.",
  "Rule of thirds: break the body into uneven proportions.",
  "Match belt and shoe colours for formality.",
  "Layer textures to add depth."
 ],
 "jewelry": [
  "Gold suits warm undertones; silver/platinum cool.",
  "Remove rings before gym and cleaning.",
  "Store pieces separately to avoid scratches.",
  "Pearls last on, first off (perfume damages them).",
  "Less is more for formal settings."
 ],
 "weddingplan": [
  "Book venue and photographer first — they fill fast.",
  "Budget: venue/catering usually ~50%.",
  "Create a shared checklist with deadlines.",
  "Plan for weather with a backup space.",
  "Eat and hydrate on the day; assign a helper."
 ],
 "birthdayplan": [
  "Pick theme, venue, guest list, then food.",
  "Order cake 3-5 days ahead.",
  "Playlist + a simple photo corner = memories.",
  "Confirm vendors a day before.",
  "Budget per head keeps costs sane."
 ],
 "partyplan": [
  "Invite with time, place, dress code and RSVP date.",
  "Food that holds well: platters, finger foods.",
  "Ice, cups and bin bags — the forgotten trio.",
  "Music low enough for conversation early.",
  "Plan an end time and transport."
 ],
 "picnicplan": [
  "Pack: blanket, water, sunscreen, wipes, bin bag.",
  "Foods that travel: sandwiches, fruit, cheese, nuts.",
  "Freeze water bottles to double as ice packs.",
  "Check park rules on grills and alcohol.",
  "Shade + a game (cards, frisbee) completes it."
 ],
 "traveltip": [
  "Photograph documents; store copies in cloud.",
  "Pack a change of clothes in hand luggage.",
  "Learn five local phrases; it opens doors.",
  "Notify your bank before foreign travel.",
  "Travel insurance is cheaper than one hospital bill."
 ],
 "packinglist": [
  "Documents, chargers, medication in hand luggage.",
  "Roll clothes to save space and reduce creases.",
  "One outfit per day plus one spare.",
  "Toiletries in a sealed pouch.",
  "Leave space for souvenirs."
 ],
 "hotelinfo": [
  "Check recent reviews, not just star rating.",
  "Confirm check-in time and deposit policy.",
  "Ask about late checkout at booking.",
  "Use the safe for passports and cash.",
  "Photograph the room on arrival for disputes."
 ],
 "flighttip": [
  "Check in online 24h before for seat choice.",
  "Arrive 2h early domestic, 3h international.",
  "Keep liquids ≤100ml in a clear bag.",
  "Download entertainment before boarding.",
  "Move and hydrate on long flights."
 ],
 "roadtrip": [
  "Service the car and check spare tyre before leaving.",
  "Plan fuel stops; don't run below quarter tank.",
  "Download offline maps for dead zones.",
  "Rotate drivers every 2 hours.",
  "Snacks, water and a playlist make miles fly."
 ],
 "camping": [
  "Pitch tent on flat ground away from water runoff.",
  "Layers beat one thick jacket.",
  "Headlamp > phone torch.",
  "Store food sealed, away from sleeping area.",
  "Leave no trace: pack out all rubbish."
 ],
 "hiking": [
  "Tell someone your route and return time.",
  "Water: roughly 0.5L per hour of hiking.",
  "Break in boots before long trails.",
  "Check weather; mountains change fast.",
  "Carry a basic first-aid kit."
 ],
 "fishing": [
  "Dawn and dusk are prime bite times.",
  "Match bait to local species and season.",
  "Check licence and catch limits.",
  "Keep hooks sharp; dull hooks lose fish.",
  "Handle catch with wet hands if releasing."
 ],
 "gardening": [
  "Most vegetables need 6+ hours of sun.",
  "Water deeply and less often to grow deep roots.",
  "Compost improves almost any soil.",
  "Mulch keeps moisture and suppresses weeds.",
  "Start with easy wins: herbs, tomatoes, greens."
 ],
 "plantcare": [
  "Check soil moisture before watering — overwatering kills.",
  "Rotate pots for even growth.",
  "Dust leaves so plants can photosynthesise.",
  "Feed during growing season only.",
  "Repot when roots circle the drainage holes."
 ],
 "petcare": [
  "Fresh water always; measure food to avoid obesity.",
  "Annual vet check + vaccinations.",
  "ID tag and microchip for dogs and cats.",
  "Enrichment: toys, walks, play daily.",
  "Never leave pets in hot cars."
 ],
 "dogtraining": [
  "Reward good behaviour immediately with treats/praise.",
  "Short sessions (5-10 min) beat long ones.",
  "Consistency: same command, same rule, everyone.",
  "Socialise puppies early and gently.",
  "Exercise first — a tired dog learns better."
 ],
 "cattraining": [
  "Use treats and clicker-style timing.",
  "Scratching posts save furniture; place near sofas.",
  "Litter box: one per cat plus one extra.",
  "Play daily with wand toys to burn energy.",
  "Never punish; redirect instead."
 ],
 "cookingtip": [
  "Salt in layers as you cook, taste often.",
  "Sharp knives are safer than dull ones.",
  "Let meat rest before slicing to keep juices.",
  "Mise en place: prep everything before heat.",
  "Acid (lemon/vinegar) brightens flat dishes."
 ],
 "bakingtip": [
  "Weigh ingredients for consistent results.",
  "Room-temperature butter and eggs emulsify better.",
  "Don't overmix batter — tough cakes result.",
  "Oven thermometer beats trusting the dial.",
  "Cool cakes fully before frosting."
 ],
 "grilling": [
  "Preheat and oil grates to prevent sticking.",
  "Two-zone fire: hot side sear, cool side finish.",
  "Use a meat thermometer; colour lies.",
  "Rest grilled meat 5-10 minutes.",
  "Marinades add flavour; sugary ones burn — apply late."
 ],
 "coffeeinfo": [
  "Water just off boil (~93°C) extracts best.",
  "Fresh beans within a month of roast.",
  "Ratio guide: 1:15 coffee to water.",
  "Espresso: 9 bars pressure, ~25-30s shot.",
  "Store beans airtight, away from light."
 ],
 "teainfo": [
  "Green tea: 80°C water to avoid bitterness.",
  "Black tea: fully boiling water.",
  "Steep 3-5 minutes; longer = bitter.",
  "Kenya is a top black-tea exporter.",
  "Chai spices: ginger, cardamom, cinnamon, cloves."
 ],
 "juiceinfo": [
  "Fresh juice is best within 24 hours.",
  "Balance sweet fruit with citrus or ginger.",
  "Leafy greens juice well with apple.",
  "Clean juicer immediately — pulp hardens.",
  "Whole fruit keeps fibre juice lacks."
 ],
 "smoothie": [
  "Base: banana or mango for creaminess.",
  "Add protein: yoghurt, milk or protein powder.",
  "Greens: spinach blends invisibly.",
  "Frozen fruit = thick texture without ice.",
  "Liquid first in blender for smooth blending."
 ],
 "salad": [
  "Dry greens well so dressing clings.",
  "Dress just before serving to avoid wilting.",
  "Add crunch (nuts/seeds) and protein for a meal.",
  "Classic vinaigrette: 3 parts oil, 1 part acid.",
  "Season the salad itself, not just dressing."
 ],
 "soup": [
  "Sweat aromatics (onion, garlic) first for depth.",
  "Stock quality makes or breaks soup.",
  "Blend half for creamy-yet-chunky texture.",
  "Finish with lemon or herbs to brighten.",
  "Soups taste better next day."
 ],
 "dessert": [
  "Tiramisu: espresso-soaked ladyfingers + mascarpone.",
  "Chocolate mousse needs gentle folding to keep air.",
  "Crème brûlée: torch sugar just before serving.",
  "Fruit sorbet: freeze, blend, refreeze.",
  "A pinch of salt enhances sweetness."
 ],
 "breakfast": [
  "Protein + fibre keeps you full: eggs, oats, yoghurt.",
  "Overnight oats save busy mornings.",
  "Kenyan chai + mandazi is a classic pairing.",
  "Prep smoothie packs in the freezer.",
  "Don't skip water; you wake dehydrated."
 ],
 "lunch": [
  "Build plates: protein, veg, whole grains.",
  "Leftovers + fresh salad = easy lunch.",
  "Meal-prep grains and proteins on Sunday.",
  "Keep emergency snacks at your desk.",
  "Walk 10 minutes after eating aids digestion."
 ],
 "dinner": [
  "One-pan dinners cut washing up.",
  "Ugali + sukuma wiki + nyama is a Kenyan staple.",
  "Stir-fries cook in minutes with prepped veg.",
  "Batch-cook sauces, freeze in portions.",
  "Eat without screens sometimes; taste more."
 ],
 "snack": [
  "Nuts, fruit, yoghurt: filling and simple.",
  "Popcorn is a whole grain; go easy on salt.",
  "Roasted chickpeas crunch like crisps.",
  "Keep snacks visible, sweets out of sight.",
  "Protein snacks curb afternoon slumps."
 ],
 "cleaningtip": [
  "Clean top to bottom, dry before wet.",
  "Microfibre cloths trap dust better.",
  "Vinegar + water cuts grease and limescale.",
  "15 minutes daily beats marathon cleans.",
  "Declutter first; cleaning clutter is wasted effort."
 ],
 "organizing": [
  "Everything needs a home; label boxes.",
  "One in, one out keeps clutter stable.",
  "Vertical storage doubles shelf space.",
  "Review paperwork monthly; scan and shred.",
  "Start with one drawer, not the whole house."
 ],
 "budgetplan": [
  "50/30/20: needs/wants/savings as a starting frame.",
  "Track every expense for one month first.",
  "Automate savings on payday.",
  "Review subscriptions quarterly.",
  "Give every shilling a job."
 ],
 "savingtip": [
  "Pay yourself first, even small amounts.",
  "Separate savings account reduces temptation.",
  "Emergency fund goal: 3-6 months expenses.",
  "SACCOs and money-market funds beat idle cash.",
  "Round up purchases and save the difference."
 ],
 "investing": [
  "Diversify; don't put everything in one asset.",
  "Time in the market beats timing the market.",
  "Understand fees; they compound too.",
  "Only invest money you won't need soon.",
  "Learn before leveraging — debt magnifies losses."
 ],
 "insuranceinfo": [
  "Health, motor and life cover protect big risks.",
  "Read exclusions before signing.",
  "Higher excess usually lowers premiums.",
  "Review cover after life changes.",
  "Keep policy documents accessible to family."
 ],
 "loaninfo": [
  "Compare total cost, not just monthly payment.",
  "APR includes fees; interest rate may not.",
  "Shorter term = less interest overall.",
  "Avoid borrowing for depreciating luxuries.",
  "Check your credit report yearly."
 ],
 "mortgageinfo": [
  "Deposit of 10-20% improves rates.",
  "Fixed vs variable: certainty vs flexibility.",
  "Budget for fees, valuation and insurance.",
  "Overpaying early cuts total interest.",
  "Get pre-approval before house hunting."
 ],
 "rentinfo": [
  "Rent ideally ≤30% of income.",
  "Inspect water, power and security before signing.",
  "Get the agreement and receipts in writing.",
  "Photograph the unit at move-in.",
  "Know notice periods in your lease."
 ],
 "homeinfo": [
  "Ventilation prevents mould; open windows daily.",
  "Test smoke alarms monthly.",
  "Know where water and power shutoffs are.",
  "Service appliances per manufacturer schedule.",
  "Keep a small toolkit and torch handy."
 ],
 "decor": [
  "Pick a palette of 3 colours and repeat them.",
  "Lighting layers: ambient, task, accent.",
  "Rugs anchor furniture groupings.",
  "Plants add life cheaply.",
  "Hang art at eye level (~145cm centre)."
 ],
 "furniture": [
  "Measure doorways before buying big pieces.",
  "Solid wood lasts; check joinery quality.",
  "Sofa depth matters for comfort — sit before buying.",
  "Multifunctional pieces suit small spaces.",
  "Second-hand quality often beats new budget."
 ]
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export default Object.entries(DATA).map(([name, items]) => ({
  name, category: 'Lifestyle', permission: 'user', description: name + ' tips/info',
  async execute({ query, reply }) {
    const q = (query || '').toLowerCase();
    const match = q ? items.filter(i => i.toLowerCase().includes(q)) : items;
    const chosen = pick(match.length ? match : items);
    await reply(`💡 *${name}*\n${chosen}${q && !match.length ? '\n(No tip matched your query; showing a general tip.)' : ''}`);
  },
}));
