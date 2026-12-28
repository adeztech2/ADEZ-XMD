// Quiz bank: local question banks, random question, answer in spoiler.
const BANKS = {
 "generalquiz": [
  [
   "How many continents are there?",
   "7"
  ],
  [
   "What colour do you get mixing blue and yellow paint?",
   "Green"
  ],
  [
   "How many minutes in 2.5 hours?",
   "150"
  ],
  [
   "Which month has 28 days in a common year?",
   "February"
  ],
  [
   "What is the main language of Brazil?",
   "Portuguese"
  ]
 ],
 "sciencequiz": [
  [
   "Chemical symbol for water?",
   "H2O"
  ],
  [
   "Force that pulls objects to Earth?",
   "Gravity"
  ],
  [
   "Gas plants absorb for photosynthesis?",
   "Carbon dioxide"
  ],
  [
   "Powerhouse of the cell?",
   "Mitochondria"
  ],
  [
   "Speed of light approx km/s?",
   "300,000 km/s"
  ]
 ],
 "historyquiz": [
  [
   "First President of Kenya?",
   "Jomo Kenyatta"
  ],
  [
   "World War II ended in which year?",
   "1945"
  ],
  [
   "Ancient Egyptians wrote in what script?",
   "Hieroglyphs"
  ],
  [
   "Who was the first man on the Moon?",
   "Neil Armstrong"
  ],
  [
   "The Berlin Wall fell in which year?",
   "1989"
  ]
 ],
 "geographyquiz": [
  [
   "Capital of Australia?",
   "Canberra"
  ],
  [
   "Longest river in the world?",
   "The Nile (generally cited)"
  ],
  [
   "Largest desert on Earth?",
   "Antarctic desert (Sahara is largest hot desert)"
  ],
  [
   "Mount Kilimanjaro is in which country?",
   "Tanzania"
  ],
  [
   "Capital of Canada?",
   "Ottawa"
  ]
 ],
 "mathquiz": [
  [
   "12 × 8 = ?",
   "96"
  ],
  [
   "Square root of 144?",
   "12"
  ],
  [
   "15% of 200?",
   "30"
  ],
  [
   "Next prime after 7?",
   "11"
  ],
  [
   "Angles in a triangle sum to?",
   "180 degrees"
  ]
 ],
 "englishquiz": [
  [
   "Synonym of 'happy'?",
   "Joyful"
  ],
  [
   "Plural of 'child'?",
   "Children"
  ],
  [
   "Past tense of 'go'?",
   "Went"
  ],
  [
   "Which is a noun: run, quickly, dog?",
   "Dog"
  ],
  [
   "Antonym of 'ancient'?",
   "Modern"
  ]
 ],
 "sportsquiz": [
  [
   "How many players does a football team field?",
   "11"
  ],
  [
   "Olympic rings count?",
   "5"
  ],
  [
   "In tennis, a score of zero is called?",
   "Love"
  ],
  [
   "Marathon distance approx?",
   "42.2 km"
  ],
  [
   "Which country invented table tennis?",
   "England"
  ]
 ],
 "musicquiz": [
  [
   "How many notes in a major scale?",
   "7 (plus octave)"
  ],
  [
   "Instrument with 88 keys?",
   "Piano"
  ],
  [
   "Bob Marley came from which country?",
   "Jamaica"
  ],
  [
   "Who composed the Moonlight Sonata?",
   "Beethoven"
  ],
  [
   "A group of four musicians is a?",
   "Quartet"
  ]
 ],
 "moviequiz": [
  [
   "Who directed Titanic?",
   "James Cameron"
  ],
  [
   "First feature-length animated film by Disney?",
   "Snow White and the Seven Dwarfs (1937)"
  ],
  [
   "Actor who played Jack in Titanic?",
   "Leonardo DiCaprio"
  ],
  [
   "Highest-grossing film series by franchise?",
   "Marvel Cinematic Universe"
  ],
  [
   "The Academy Awards are also called?",
   "The Oscars"
  ]
 ],
 "techquiz": [
  [
   "What does CPU stand for?",
   "Central Processing Unit"
  ],
  [
   "Who co-founded Microsoft with Paul Allen?",
   "Bill Gates"
  ],
  [
   "HTML stands for?",
   "HyperText Markup Language"
  ],
  [
   "1 byte equals how many bits?",
   "8"
  ],
  [
   "What does URL stand for?",
   "Uniform Resource Locator"
  ]
 ],
 "animalquiz": [
  [
   "Fastest land animal?",
   "Cheetah"
  ],
  [
   "Largest mammal?",
   "Blue whale"
  ],
  [
   "A group of wolves is a?",
   "Pack"
  ],
  [
   "How many legs does a spider have?",
   "8"
  ],
  [
   "Baby frog is called?",
   "Tadpole"
  ]
 ],
 "plantquiz": [
  [
   "Process plants use to make food?",
   "Photosynthesis"
  ],
  [
   "Largest flower in the world?",
   "Rafflesia arnoldii"
  ],
  [
   "Bamboo is a type of?",
   "Grass"
  ],
  [
   "Which part of plant absorbs water?",
   "Roots"
  ],
  [
   "Trees that shed leaves yearly are?",
   "Deciduous"
  ]
 ],
 "spacequiz": [
  [
   "Closest star to Earth?",
   "The Sun"
  ],
  [
   "Planet known as Red Planet?",
   "Mars"
  ],
  [
   "First satellite launched (1957)?",
   "Sputnik 1"
  ],
  [
   "Galaxy containing our solar system?",
   "Milky Way"
  ],
  [
   "Moon phase when fully lit?",
   "Full moon"
  ]
 ],
 "kenyaquiz": [
  [
   "Capital city of Kenya?",
   "Nairobi"
  ],
  [
   "Kenya's currency?",
   "Kenyan shilling (KES)"
  ],
  [
   "Highest mountain in Kenya?",
   "Mount Kenya"
  ],
  [
   "Lake shared by Kenya, Uganda, Tanzania?",
   "Lake Victoria"
  ],
  [
   "Kenya gained independence in which year?",
   "1963"
  ]
 ],
 "africaquiz": [
  [
   "Largest country in Africa by area?",
   "Algeria"
  ],
  [
   "Capital of Egypt?",
   "Cairo"
  ],
  [
   "Longest river in Africa?",
   "The Nile"
  ],
  [
   "Sahara is located on which continent?",
   "Africa"
  ],
  [
   "Capital of South Africa (administrative)?",
   "Pretoria"
  ]
 ],
 "worldquiz": [
  [
   "Most populous country (2024)?",
   "India"
  ],
  [
   "Capital of France?",
   "Paris"
  ],
  [
   "Smallest country in the world?",
   "Vatican City"
  ],
  [
   "Ocean between Africa and Australia?",
   "Indian Ocean"
  ],
  [
   "Currency of Japan?",
   "Yen"
  ]
 ],
 "biblequiz": [
  [
   "First book of the Bible?",
   "Genesis"
  ],
  [
   "Who built the ark?",
   "Noah"
  ],
  [
   "How many disciples did Jesus choose?",
   "12"
  ],
  [
   "King known for wisdom in the Old Testament?",
   "Solomon"
  ],
  [
   "Town where Jesus was born?",
   "Bethlehem"
  ]
 ],
 "islamquiz": [
  [
   "Holy book of Islam?",
   "Qur'an"
  ],
  [
   "Month of fasting?",
   "Ramadan"
  ],
  [
   "City of the Kaaba?",
   "Mecca"
  ],
  [
   "How many pillars of Islam?",
   "5"
  ],
  [
   "Prophet who received the Qur'an?",
   "Muhammad"
  ]
 ],
 "literaturequiz": [
  [
   "Who wrote Romeo and Juliet?",
   "William Shakespeare"
  ],
  [
   "Author of Things Fall Apart?",
   "Chinua Achebe"
  ],
  [
   "Harry Potter author?",
   "J.K. Rowling"
  ],
  [
   "A poem of 14 lines is a?",
   "Sonnet"
  ],
  [
   "Who wrote Pride and Prejudice?",
   "Jane Austen"
  ]
 ],
 "artquiz": [
  [
   "Who painted the Starry Night?",
   "Vincent van Gogh"
  ],
  [
   "Primary colours are red, blue and?",
   "Yellow"
  ],
  [
   "Sculptor of the marble David in Florence?",
   "Michelangelo"
  ],
  [
   "Art movement of Monet?",
   "Impressionism"
  ],
  [
   "What do you mix to get purple paint?",
   "Red and blue"
  ]
 ],
 "foodquiz": [
  [
   "Sushi originates from which country?",
   "Japan"
  ],
  [
   "Main ingredient in guacamole?",
   "Avocado"
  ],
  [
   "Which fruit keeps the doctor away (saying)?",
   "Apple"
  ],
  [
   "Ugali is made from?",
   "Maize flour (cornmeal)"
  ],
  [
   "Spice that gives curry its yellow colour?",
   "Turmeric"
  ]
 ],
 "carquiz": [
  [
   "What does ABS stand for in cars?",
   "Anti-lock Braking System"
  ],
  [
   "Country of origin of Toyota?",
   "Japan"
  ],
  [
   "Fuel made from crude oil for most cars?",
   "Petrol/gasoline"
  ],
  [
   "How many wheels does a standard car have?",
   "4"
  ],
  [
   "Electric car company founded by Elon Musk?",
   "Tesla"
  ]
 ],
 "phonequiz": [
  [
   "First iPhone released in which year?",
   "2007"
  ],
  [
   "Android is developed by which company?",
   "Google"
  ],
  [
   "SIM stands for?",
   "Subscriber Identity Module"
  ],
  [
   "M-Pesa launched in which country?",
   "Kenya"
  ],
  [
   "What does 5G mean?",
   "Fifth generation mobile network"
  ]
 ],
 "computerquiz": [
  [
   "Brain of the computer?",
   "CPU"
  ],
  [
   "Temporary memory is called?",
   "RAM"
  ],
  [
   "Inventor of the World Wide Web?",
   "Tim Berners-Lee"
  ],
  [
   "File extension for executable on Windows?",
   ".exe"
  ],
  [
   "Shortcut for copy on Windows?",
   "Ctrl+C"
  ]
 ],
 "internetquiz": [
  [
   "What does HTTP stand for?",
   "HyperText Transfer Protocol"
  ],
  [
   "Most visited website type for search?",
   "Google (search engine)"
  ],
  [
   "Email symbol separating user and domain?",
   "@"
  ],
  [
   "Wi-Fi is used for?",
   "Wireless internet access"
  ],
  [
   "What does www stand for?",
   "World Wide Web"
  ]
 ],
 "healthquiz": [
  [
   "Vitamin produced in skin by sunlight?",
   "Vitamin D"
  ],
  [
   "Normal human body temperature approx?",
   "37°C"
  ],
  [
   "Organ that pumps blood?",
   "Heart"
  ],
  [
   "How many bones in adult human body?",
   "206"
  ],
  [
   "Drink mainly recommended for hydration?",
   "Water"
  ]
 ],
 "businessquiz": [
  [
   "CEO stands for?",
   "Chief Executive Officer"
  ],
  [
   "Money a business earns before costs?",
   "Revenue"
  ],
  [
   "A market with one seller is a?",
   "Monopoly"
  ],
  [
   "SWOT: S stands for?",
   "Strengths"
  ],
  [
   "Profit = revenue minus?",
   "Costs/expenses"
  ]
 ],
 "financequiz": [
  [
   "Interest calculated on principal + interest?",
   "Compound interest"
  ],
  [
   "Kenya's stock exchange is in which city?",
   "Nairobi"
  ],
  [
   "Inflation means prices generally?",
   "Rise"
  ],
  [
   "A loan secured by property is a?",
   "Mortgage"
  ],
  [
   "VAT in Kenya standard rate?",
   "16%"
  ]
 ],
 "lawquiz": [
  [
   "Supreme law of Kenya?",
   "The Constitution of Kenya"
  ],
  [
   "A person who brings a civil case is the?",
   "Plaintiff"
  ],
  [
   "Innocent until proven?",
   "Guilty"
  ],
  [
   "Highest court in Kenya?",
   "Supreme Court"
  ],
  [
   "A written law passed by parliament is an?",
   "Act of Parliament"
  ]
 ],
 "politicsquiz": [
  [
   "Kenya's parliament has how many houses?",
   "2 (National Assembly and Senate)"
  ],
  [
   "Voting age in Kenya?",
   "18"
  ],
  [
   "Head of government in UK is the?",
   "Prime Minister"
  ],
  [
   "Democracy means rule by?",
   "The people"
  ],
  [
   "Kenya's electoral body abbreviation?",
   "IEBC"
  ]
 ]
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export default Object.entries(BANKS).map(([name, bank]) => ({
  name, category: 'Quiz', permission: 'user', description: name + ' question',
  async execute({ reply }) {
    const [question, answer] = pick(bank);
    await reply(`❓ *${name}*\n${question}\n\nAnswer: ||${answer}||`);
  },
}));
