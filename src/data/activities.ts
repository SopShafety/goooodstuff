import type {
  Activity,
  ActivityCategory,
  DiscoverDateItem,
} from '../types';

const BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const activityImage = (filename: string) => `${BASE_URL}images/activities/${filename}`;

export const ALL_CATEGORIES: ActivityCategory[] = [
  'Craft',
  'Food',
  'Culture',
  'Wellness',
  'Outdoor',
  'Social',
];

export const DISCOVER_DATES: DiscoverDateItem[] = [
  { iso: '2026-08-20', dayShort: 'Thu', dayNum: '20', monthShort: 'Aug', label: 'Thu 20 Aug' },
  { iso: '2026-08-21', dayShort: 'Fri', dayNum: '21', monthShort: 'Aug', label: 'Fri 21 Aug' },
  { iso: '2026-08-22', dayShort: 'Sat', dayNum: '22', monthShort: 'Aug', label: 'Sat 22 Aug' },
  { iso: '2026-08-23', dayShort: 'Sun', dayNum: '23', monthShort: 'Aug', label: 'Sun 23 Aug' },
  { iso: '2026-08-24', dayShort: 'Mon', dayNum: '24', monthShort: 'Aug', label: 'Mon 24 Aug' },
  { iso: '2026-08-25', dayShort: 'Tue', dayNum: '25', monthShort: 'Aug', label: 'Tue 25 Aug' },
  { iso: '2026-08-26', dayShort: 'Wed', dayNum: '26', monthShort: 'Aug', label: 'Wed 26 Aug' },
];

export const ACTIVITIES: Activity[] = [
  {
    slug: 'pottery',
    title: 'Wheel-Throwing Pottery',
    tagline: 'Center clay, shape two stoneware pieces, and unwind in a leafy Ari studio.',
    category: 'Craft',
    neighborhood: 'Ari',
    meetingPoint: 'Soi Ari 4, Phaya Thai',
    meetingNote: '6 min walk from Ari BTS Exit 3 — look for the terracotta gate',
    hostName: 'Ari Clay Studio',
    hostBio:
      'Founded by Silpakorn ceramicist Ploy & team, hosting intimate wheel-throwing sessions since 2021.',
    price: 850,
    youthPrice: 425,
    youthAllowed: true,
    youthNote: '50% off for ages 10–17',
    budgetTier: '฿฿',
    durationHours: 2,
    durationLabel: '2 hrs',
    durationBucket: '1–2 hr',
    maxGroupSize: 6,
    groupSizeLabel: 'Max 6',
    rating: 4.9,
    reviewCount: 128,
    distanceKm: 1.4,
    timeOfDay: 'Afternoon',
    nextSlotLabel: 'Thu 14:00',
    defaultDate: '2026-08-20',
    defaultTime: '14:00',
    slots: {
      '2026-08-20': ['14:00', '17:00'],
      '2026-08-22': ['10:30', '14:00'],
      '2026-08-23': ['14:00'],
      '2026-08-26': ['14:00', '17:00'],
      '2026-08-29': ['10:30', '14:00'],
    },
    mapPos: { x: 40, y: 36 },
    images: [
      {
        url: activityImage('pottery-1.png'),
        alt: 'Hands shaping wet stoneware clay on a pottery wheel in sunlit studio',
        caption: 'Guided centering and pulling on your own electric wheel',
      },
      {
        url: activityImage('pottery-2.png'),
        alt: 'Finished ceramic mugs and bowls drying on wooden studio shelves',
        caption: 'Pick your favorite glaze from 12 house-mixed finishes',
      },
      {
        url: activityImage('pottery-3.png'),
        alt: 'Cozy leafy ceramic studio in Ari with aprons and clay tools',
        caption: 'Small-group studio tucked down quiet Soi Ari 4',
      },
    ],
    about: {
      intro:
        'Spend two unhurried hours getting your hands muddy in a sun-drenched garden studio in Ari. Complete beginners welcome — you will throw up to two stoneware vessels with close 1-on-1 guidance.',
      steps: [
        {
          title: 'Clay prep & studio welcome',
          description: 'Sip iced oolong tea, tie on a linen apron, and wedge your stoneware clay.',
        },
        {
          title: 'Wheel demo & centering',
          description: 'Learn steady hand positioning to center clay smoothly on the wheel.',
        },
        {
          title: 'Shape two pieces',
          description: 'Throw a matcha bowl, espresso cup, or bud vase at your own pace.',
        },
        {
          title: 'Glaze selection',
          description: 'Choose your glaze finish; we trim, bisque, and kiln-fire ready in 2 weeks.',
        },
      ],
      included: [
        '1.5 kg Thai stoneware clay',
        'Apron, tools & individual pottery wheel',
        'Kiln firing & glazing for 2 pieces',
        'Iced oolong tea & studio snacks',
      ],
      takeHome: '2 kiln-fired ceramic pieces (pickup in Ari or Bangkok courier)',
      goodToKnow: [
        'Trim fingernails short before class for easier throwing',
        'Wear clothes you don’t mind getting a little clay on (washes right out)',
        'Complete beginners welcome — no prior experience needed',
        'Small group · max 6 wheels per session',
      ],
    },
    reviews: [
      {
        id: 'pottery-r1',
        author: 'Nicha K.',
        initials: 'NK',
        rating: 5,
        date: '2 weeks ago',
        text: 'Ploy is the most patient teacher ever. I walked in terrified of collapsing my bowl and walked out with two genuinely cute mugs.',
      },
      {
        id: 'pottery-r2',
        author: 'Daniel M.',
        initials: 'DM',
        rating: 5,
        date: '1 month ago',
        text: 'Super calming afternoon away from Bangkok traffic. The studio playlist, iced tea, and natural light make it feel like a mini retreat.',
      },
      {
        id: 'pottery-r3',
        author: 'Fern P.',
        initials: 'FP',
        rating: 4.8,
        date: '1 month ago',
        text: 'Went solo and ended up chatting with everyone at the table. Picked up my speckled green matcha bowl two weeks later — obsessed!',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 24 hours before start time.',
  },
  {
    slug: 'cooking',
    title: 'Market-to-Table Thai Cooking',
    tagline: 'Shop a neighborhood morning market, pound fresh curry paste, and cook a three-dish feast.',
    category: 'Food',
    neighborhood: 'Phrom Phong',
    meetingPoint: 'Phrom Phong BTS, exit 3',
    meetingNote: 'Meet your host by the Benchasiri Park stairs under BTS Exit 3',
    hostName: 'Bangkok Home Kitchen',
    hostBio:
      'Chef Pim & family open their sunlit Phrom Phong townhouse kitchen for seasonal Thai home cooking.',
    price: 1200,
    youthPrice: 600,
    youthAllowed: true,
    youthNote: '50% off for ages 8–17',
    budgetTier: '฿฿฿',
    durationHours: 3,
    durationLabel: '3 hrs',
    durationBucket: '2+ hr',
    maxGroupSize: 8,
    groupSizeLabel: 'Max 8',
    rating: 4.8,
    reviewCount: 214,
    distanceKm: 2.8,
    timeOfDay: 'Morning',
    nextSlotLabel: 'Thu 10:00',
    defaultDate: '2026-08-20',
    defaultTime: '10:00',
    slots: {
      '2026-08-20': ['10:00', '16:00'],
      '2026-08-21': ['10:00'],
      '2026-08-22': ['10:00', '14:00'],
      '2026-08-25': ['10:00'],
      '2026-08-28': ['10:00', '16:00'],
    },
    mapPos: { x: 56, y: 51 },
    images: [
      {
        url: activityImage('cooking-1.png'),
        alt: 'Fresh Thai herbs, mortar and pestle, and vibrant green curry ingredients on a wooden counter',
        caption: 'Pound aromatic curry paste from scratch in a granite mortar',
      },
      {
        url: activityImage('cooking-2.png'),
        alt: 'Bangkok local morning market stalls overflowing with chilies, galangal, and kaffir lime',
        caption: 'Guided herb & spice tasting walk through the local market',
      },
      {
        url: activityImage('cooking-3.png'),
        alt: 'Three freshly plated Thai dishes served family-style at a warm dining table',
        caption: 'Sit down together for the three-course meal you cooked',
      },
    ],
    about: {
      intro:
        'Taste Bangkok through its neighborhood market stalls before stepping into a breezy home kitchen. You will learn how Thai cooks balance heat, sweetness, tang, and umami without measuring spoons.',
      steps: [
        {
          title: 'Market walk',
          description: 'Explore produce stalls with Chef Pim to smell, taste, and pick seasonal herbs.',
        },
        {
          title: 'Curry paste from scratch',
          description: 'Pound lemongrass, galangal, shallots, and chilies by hand in a stone mortar.',
        },
        {
          title: 'Cook three dishes',
          description: 'Wok-fry, simmer, and plate green curry, crispy pomelo salad, and mango sticky rice.',
        },
        {
          title: 'Eat together',
          description: 'Gather around the family table with chilled lemongrass-pandan tea to enjoy your feast.',
        },
      ],
      included: [
        'All ingredients',
        'Recipe cards',
        'Full meal and drinks',
      ],
      takeHome: 'Printed recipe cards',
      goodToKnow: [
        'Tell us about allergies when booking',
        'Vegetarian option available',
        'No experience needed',
        'Small group · max 8',
      ],
    },
    reviews: [
      {
        id: 'cooking-r1',
        author: 'Tawan S.',
        initials: 'TS',
        rating: 5,
        date: '1 week ago',
        text: 'Even as a local who eats Thai food every day, learning how to build green curry paste from scratch was eye-opening. So generous and fun!',
      },
      {
        id: 'cooking-r2',
        author: 'Claire B.',
        initials: 'CB',
        rating: 4.9,
        date: '3 weeks ago',
        text: 'The market walk alone was worth it. Chef Pim effortlessly adapted my station to vegetarian without losing any flavor.',
      },
      {
        id: 'cooking-r3',
        author: 'Kenji H.',
        initials: 'KH',
        rating: 4.7,
        date: '1 month ago',
        text: 'Warm home kitchen vibes, zero tourist-factory energy. Already remade the pomelo salad twice using the recipe cards.',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 24 hours before start time.',
  },
  {
    slug: 'wine',
    title: 'Natural Wine Social',
    tagline: 'Four low-intervention pours, vinyl records, and easy conversation in a hidden Thonglor loft.',
    category: 'Social',
    neighborhood: 'Thonglor',
    meetingPoint: 'Thonglor Soi 10',
    meetingNote: 'Upstairs above the coffee roastery on Soi 10 — buzzer #2',
    hostName: 'Cellar 10 Collective',
    hostBio:
      'Independent sommeliers & vinyl collectors pouring small-batch natural wines from Europe and Chiang Mai.',
    price: 690,
    youthPrice: 690,
    youthAllowed: false,
    youthNote: '20+ only (Thailand legal drinking age)',
    budgetTier: '฿฿',
    durationHours: 2,
    durationLabel: '2 hrs',
    durationBucket: '1–2 hr',
    maxGroupSize: 14,
    groupSizeLabel: 'Up to 14',
    rating: 4.7,
    reviewCount: 96,
    distanceKm: 3.6,
    timeOfDay: 'Evening',
    nextSlotLabel: 'Fri 19:30',
    defaultDate: '2026-08-21',
    defaultTime: '19:30',
    slots: {
      '2026-08-21': ['19:30'],
      '2026-08-22': ['19:30'],
      '2026-08-26': ['19:30'],
      '2026-08-28': ['19:30'],
      '2026-08-29': ['19:30'],
    },
    mapPos: { x: 64, y: 65 },
    images: [
      {
        url: activityImage('wine-1.png'),
        alt: 'Amber skin-contact and natural red wines poured in candlelight at a cozy wooden bar',
        caption: 'Curated flight of 4 natural wines — pét-nat, orange, chilled red & wild white',
      },
      {
        url: activityImage('wine-2.png'),
        alt: 'Friends clinking wine glasses around an artisanal cheese and sourdough grazing board',
        caption: 'Designed for solo goers and friends looking to meet new people',
      },
      {
        url: activityImage('wine-3.png'),
        alt: 'Warmly lit Thonglor loft with vinyl turntable and bottles lined along wooden shelves',
        caption: 'All-vinyl listening set all evening in our Soi 10 loft',
      },
    ],
    about: {
      intro:
        'Skip the stiff tasting notes. Our Friday social pairs four funky, super-drinkable natural wines with warm conversation prompts, sourdough & Thai artisanal cheeses, and a relaxed vinyl soundtrack.',
      steps: [
        {
          title: 'Welcome pét-nat',
          description: 'Grab a chilled sparkling glass on arrival and settle into the loft.',
        },
        {
          title: 'Three guided pours',
          description: 'Taste skin-contact orange, chilled Jura-style red, and a surprise wildcard bottle.',
        },
        {
          title: 'Grazing & table swaps',
          description: 'Share locally made cheeses, pickles, and easy icebreaker cards — zero awkwardness.',
        },
        {
          title: 'Open vinyl hangout',
          description: 'Request a record, order another glass, or trade neighborhood tips.',
        },
      ],
      included: [
        '4 tasting pours (75 ml each) of natural wine',
        'Artisanal cheese, sourdough & seasonal fruit board',
        'Sparkling water & non-alcoholic botanical option on request',
      ],
      takeHome: 'Tasting zine with bottle notes & Bangkok wine bar map',
      goodToKnow: [
        'Guests must be 20+ with valid photo ID (Thailand alcohol law)',
        '70% of guests attend solo — super welcoming vibe',
        'Non-alcoholic wild-fermented tea flight available if requested',
        'Up to 14 guests around one long table',
      ],
    },
    reviews: [
      {
        id: 'wine-r1',
        author: 'Mintra W.',
        initials: 'MW',
        rating: 5,
        date: '1 week ago',
        text: 'Came alone after a long week at work and left with three new friends and a new favorite orange wine. Zero pretension.',
      },
      {
        id: 'wine-r2',
        author: 'Alex R.',
        initials: 'AR',
        rating: 4.6,
        date: '3 weeks ago',
        text: 'Great pours and awesome vinyl selection. The tasting zine is such a thoughtful touch.',
      },
      {
        id: 'wine-r3',
        author: 'Prae L.',
        initials: 'PL',
        rating: 4.7,
        date: '2 months ago',
        text: 'Coziest Friday night plan in Thonglor. Highly recommend grabbing dinner nearby afterwards with the group.',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 24 hours before start time.',
  },
  {
    slug: 'yoga',
    title: 'Rooftop Sunset Yoga',
    tagline: 'Golden-hour vinyasa flow 18 floors above Sathorn with Bangkok skyline breezes.',
    category: 'Wellness',
    neighborhood: 'Sathorn',
    meetingPoint: 'Sathorn Soi 11, rooftop level',
    meetingNote: 'Check in at the lobby desk for rooftop lift keycard (Floor 18)',
    hostName: 'SkyMat Collective',
    hostBio:
      'Certified Bangkok movement teachers hosting breezy open-air sunset flows for all levels.',
    price: 450,
    youthPrice: 225,
    youthAllowed: true,
    youthNote: '50% off for ages 12–17',
    budgetTier: '฿',
    durationHours: 1,
    durationLabel: '1 hr',
    durationBucket: 'Under 1 hr',
    maxGroupSize: 12,
    groupSizeLabel: 'Max 12',
    rating: 4.9,
    reviewCount: 173,
    distanceKm: 2.1,
    featuredSpan: true,
    timeOfDay: 'Evening',
    nextSlotLabel: 'Thu 17:30',
    defaultDate: '2026-08-20',
    defaultTime: '17:30',
    slots: {
      '2026-08-20': ['17:30'],
      '2026-08-21': ['17:30'],
      '2026-08-23': ['17:30'],
      '2026-08-24': ['17:30'],
      '2026-08-26': ['17:30'],
      '2026-08-27': ['17:30'],
      '2026-08-30': ['17:30'],
    },
    mapPos: { x: 47, y: 76 },
    images: [
      {
        url: activityImage('yoga-1.png'),
        alt: 'Small group practicing sunset yoga on a wooden rooftop overlooking Bangkok skyline',
        caption: 'Unwind as the sky turns amber and pink over Sathorn',
      },
      {
        url: activityImage('yoga-2.png'),
        alt: 'Yoga mats, cork blocks, and chilled herbal towels laid out on a breezy terrace',
        caption: 'Manduka mats, cork blocks, and cold lemongrass towels provided',
      },
      {
        url: activityImage('yoga-3.png'),
        alt: 'Relaxing evening savasana with warm string lights and city skyline at dusk',
        caption: 'Closing breathwork and singing-bowl savasana under the city lights',
      },
    ],
    about: {
      intro:
        'Trade the rush-hour BTS for an hour of fluid movement and deep breathwork high above Sathorn. Our golden-hour flow is tailored for stiff desk shoulders and curious beginners alike.',
      steps: [
        {
          title: 'Arrive & settle in',
          description: 'Roll out a provided Manduka mat and catch the late-afternoon breeze.',
        },
        {
          title: 'Breath & mobility warm-up',
          description: 'Shake off the workday with slow neck, shoulder, and hip openers.',
        },
        {
          title: 'Golden-hour vinyasa',
          description: '40 minutes of steady, all-levels flow with clear options for every body.',
        },
        {
          title: 'Dusk savasana & tea',
          description: 'Cool lemongrass towel, sound-bowl rest, and chilled butterfly-pea tea.',
        },
      ],
      included: [
        'Sanitized Manduka mat & cork blocks',
        'Chilled lemongrass face towel',
        'Iced butterfly-pea & ginger tea after class',
        'Covered glass pavilion backup if it rains',
      ],
      goodToKnow: [
        'Arrive 10 minutes early for the rooftop elevator',
        'Changing room & lockers available on Floor 17',
        'All levels welcome — beginners encouraged',
        'Small group · max 12 mats',
      ],
    },
    reviews: [
      {
        id: 'yoga-r1',
        author: 'Bua T.',
        initials: 'BT',
        rating: 5,
        date: '5 days ago',
        text: 'Watching the Mahanakhon skyline light up during savasana is pure magic. Best ฿450 I spend every week.',
      },
      {
        id: 'yoga-r2',
        author: 'Samira N.',
        initials: 'SN',
        rating: 4.9,
        date: '2 weeks ago',
        text: 'Super thoughtful pacing and zero intimidating studio energy. Loved the cold lemongrass towel at the end.',
      },
      {
        id: 'yoga-r3',
        author: 'Mark C.',
        initials: 'MC',
        rating: 4.9,
        date: '1 month ago',
        text: 'First yoga class in years and felt completely comfortable. Breeze up on the 18th floor keeps it surprisingly cool.',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 12 hours before start time.',
  },
  {
    slug: 'heritage',
    title: 'Old Town Heritage Walk',
    tagline: 'Hidden shrines, cast-iron workshops, street art alleys, and charcoal-brewed coffee in Talad Noi.',
    category: 'Culture',
    neighborhood: 'Talad Noi',
    meetingPoint: 'Talad Noi, Chinatown',
    meetingNote: 'Meet outside Holy Rosary Church gate near River City pier',
    hostName: 'Soi Stories BKK',
    hostBio:
      'Architectural historians and third-generation Chinatown locals sharing living neighborhood stories.',
    price: 550,
    youthPrice: 275,
    youthAllowed: true,
    youthNote: '50% off for ages 8–17',
    budgetTier: '฿',
    durationHours: 2,
    durationLabel: '2 hrs',
    durationBucket: '1–2 hr',
    maxGroupSize: 10,
    groupSizeLabel: 'Max 10',
    rating: 4.6,
    reviewCount: 84,
    distanceKm: 4.3,
    timeOfDay: 'Morning',
    nextSlotLabel: 'Sat 09:00',
    defaultDate: '2026-08-22',
    defaultTime: '09:00',
    slots: {
      '2026-08-22': ['09:00', '15:30'],
      '2026-08-23': ['09:00'],
      '2026-08-24': ['09:00'],
      '2026-08-25': ['09:00'],
      '2026-08-29': ['09:00', '15:30'],
    },
    mapPos: { x: 35, y: 85 },
    images: [
      {
        url: activityImage('heritage-1.png'),
        alt: 'Sunlit narrow alley in Talad Noi with vintage shophouses, murals, and potted plants',
        caption: 'Wander 200-year-old riverside lanes before the midday heat',
      },
      {
        url: activityImage('heritage-2.png'),
        alt: 'Traditional Chinese courtyard mansion and ornate red shrine doorway in Bangkok Old Town',
        caption: 'Step inside tucked-away family courtyards & heritage shrines',
      },
      {
        url: activityImage('heritage-3.png'),
        alt: 'Traditional iced Thai coffee and warm pastry served on a wooden counter in an old shophouse',
        caption: 'Tasting stops for charcoal-roasted coffee & handmade sesame puffs',
      },
    ],
    about: {
      intro:
        'Explore Bangkok’s oldest riverside trading quarter at walking pace. We weave past century-old machine shops, Hokkien courtyards, and contemporary street murals while sampling beloved local snacks.',
      steps: [
        {
          title: 'Riverside origins',
          description: 'Start at Holy Rosary Church and trace Talad Noi’s early harbor trade.',
        },
        {
          title: 'Shophouse alleys & craftspeople',
          description: 'Peek into metal workshops, antique shrines, and So Heng Tai mansion.',
        },
        {
          title: 'Neighborhood snack stops',
          description: 'Taste warm chive dumplings and iced charcoal-brewed coffee from third-gen makers.',
        },
        {
          title: 'Hidden café finale',
          description: 'Wrap up by the Chao Phraya with a curated map of spots to linger after.',
        },
      ],
      included: [
        '2-hour guided walk with local historian',
        '2 local snack tastings & traditional iced coffee/tea',
        'Printed illustrated Talad Noi pocket map',
      ],
      takeHome: 'Illustrated Talad Noi pocket map',
      goodToKnow: [
        'Wear comfortable walking shoes & bring sunglasses or a hat',
        'Easy flat route (~2.2 km) with shaded pauses',
        'Camera-friendly — plenty of time for photos',
        'Small group · max 10 guests',
      ],
    },
    reviews: [
      {
        id: 'heritage-r1',
        author: 'Pimchanok D.',
        initials: 'PD',
        rating: 4.8,
        date: '2 weeks ago',
        text: 'I’ve walked past Talad Noi dozens of times and never knew half of these courtyards existed. Our guide knew every shopkeeper by name.',
      },
      {
        id: 'heritage-r2',
        author: 'Leo V.',
        initials: 'LV',
        rating: 4.6,
        date: '1 month ago',
        text: 'Pacing was spot on for a Saturday morning. The sesame puff stop and riverside coffee were highlights.',
      },
      {
        id: 'heritage-r3',
        author: 'Grace Y.',
        initials: 'GY',
        rating: 4.5,
        date: '2 months ago',
        text: 'Rich storytelling without feeling like a lecture. Great mix of architecture, street art, and food.',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 24 hours before start time.',
  },
  {
    slug: 'kayak',
    title: 'Bang Krachao Canal Kayak',
    tagline: 'Paddle shaded mangrove canals through Bangkok’s “Green Lung” with fresh coconut breaks.',
    category: 'Outdoor',
    neighborhood: 'Bang Krachao',
    meetingPoint: 'Bang Krachao pier',
    meetingNote: 'Take the 5-min wooden ferry from Wat Khlong Toei Nok pier — we meet right at the dock',
    hostName: 'Green Lung Paddlers',
    hostBio:
      'Local eco-guides leading low-impact morning paddles across Phra Pradaeng’s lush canal network.',
    price: 990,
    youthPrice: 495,
    youthAllowed: true,
    youthNote: '50% off for ages 8–17 (tandem kayak with adult)',
    budgetTier: '฿฿',
    durationHours: 3,
    durationLabel: '3 hrs',
    durationBucket: '2+ hr',
    maxGroupSize: 8,
    groupSizeLabel: 'Max 8',
    rating: 4.8,
    reviewCount: 141,
    distanceKm: 6.2,
    timeOfDay: 'Morning',
    nextSlotLabel: 'Sat 07:30',
    defaultDate: '2026-08-22',
    defaultTime: '07:30',
    slots: {
      '2026-08-22': ['07:30'],
      '2026-08-23': ['07:30', '14:30'],
      '2026-08-25': ['07:30'],
      '2026-08-29': ['07:30'],
      '2026-08-30': ['07:30'],
    },
    mapPos: { x: 60, y: 27 },
    images: [
      {
        url: activityImage('kayak-1.png'),
        alt: 'Kayakers paddling quietly along a lush green palm-lined canal in Bang Krachao at morning light',
        caption: 'Glide beneath nipa palms just 15 minutes from central Bangkok',
      },
      {
        url: activityImage('kayak-2.png'),
        alt: 'Traditional wooden stilt houses and tropical gardens beside calm emerald water',
        caption: 'Spot kingfishers, water monitors, and riverside stilted gardens',
      },
      {
        url: activityImage('kayak-3.png'),
        alt: 'Fresh young coconuts and tropical fruit served at a shaded canal-side deck',
        caption: 'Mid-paddle stop for chilled Nam Hom coconut & canal-side snacks',
      },
    ],
    about: {
      intro:
        'Cross the river and suddenly the skyscrapers vanish. Glide by kayak through calm, tree-canopied khlongs in Bang Krachao, pausing at a family orchard for chilled young coconuts.',
      steps: [
        {
          title: 'Pier briefing & gear-up',
          description: 'Fit your life vest, waterproof dry bag, and practice easy paddle strokes.',
        },
        {
          title: 'Mangrove & palm canals',
          description: 'Follow our guide through calm back-canals lined with nipa palms and orchids.',
        },
        {
          title: 'Orchard coconut break',
          description: 'Dock at a shaded riverside deck for fresh coconuts and seasonal fruit.',
        },
        {
          title: 'Easy loop back to pier',
          description: 'Return with the gentle tide — rinse off at our boathouse before exploring Bang Nam Phueng.',
        },
      ],
      included: [
        'Single or tandem sit-on-top kayak & paddle',
        'Life vest & 10L waterproof dry bag',
        'Fresh Nam Hom coconut, fruit & cold drinking water',
        'Certified water-safety guide & candid trip photos',
      ],
      goodToKnow: [
        'Wear quick-dry clothing, sandals with straps, and sunscreen',
        'Basic swimming comfort helpful; life vests worn at all times',
        'Beginner-friendly flat water — no rapids or heavy wakes',
        'Small group · max 8 paddlers',
      ],
    },
    reviews: [
      {
        id: 'kayak-r1',
        author: 'Natthapong R.',
        initials: 'NR',
        rating: 5,
        date: '1 week ago',
        text: 'Hard to believe this jungle is ten minutes across the river from Khlong Toei. Early 7:30 start kept it cool and peaceful.',
      },
      {
        id: 'kayak-r2',
        author: 'Hannah L.',
        initials: 'HL',
        rating: 4.8,
        date: '3 weeks ago',
        text: 'Super stable kayaks and lovely guides. We saw two bright blue kingfishers and drank the sweetest coconut afterwards.',
      },
      {
        id: 'kayak-r3',
        author: 'Jo P.',
        initials: 'JP',
        rating: 4.7,
        date: '1 month ago',
        text: 'Great Saturday morning reset! Tip: head to Bang Nam Phueng floating market right after for lunch.',
      },
    ],
    cancellationPolicy: 'Free cancellation up to 24 hours before start time (or full refund for heavy storm).',
  },
];

export function getActivityBySlug(slug: string | undefined): Activity | undefined {
  if (!slug) return undefined;
  return ACTIVITIES.find((activity) => activity.slug === slug);
}

export function formatPrice(amount: number): string {
  return `฿${Math.round(amount).toLocaleString('en-US')}`;
}

function parseIsoDate(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Formats '2026-08-21' -> 'Fri, 21 Aug' */
export function formatDateShort(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Formats '2026-08-21' -> 'Friday, 21 August 2026' */
export function formatDateLong(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  const weekdaysLong = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return `${weekdaysLong[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}
