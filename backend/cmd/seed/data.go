package main

// Seed catalog. Images are Steam's public store art, referenced by URL.

type game struct {
	slug        string
	name        string
	steamAppID  int
	description string
	releaseDate string
	developer   string
	publisher   string
	genres      []string
	typ         string // game or dlc
	// landscape uses Steam's header art; set for apps with no portrait cover.
	landscape bool
	// Editions sold as separate products: one per platform and region.
	editions []edition
}

type edition struct {
	platform  string
	region    string
	msrpCents int
	// popularity weights how often seeded buyers pick this product,
	// which shapes the best sellers block.
	popularity int
}

type seller struct {
	name   string
	rating float64
}

var sellers = []seller{
	{"PixelVault", 4.92},
	{"KeyHarbor", 4.81},
	{"NordicCodes", 4.76},
	{"GameDropLT", 4.65},
	{"LootLane", 4.53},
	{"CodeCrate", 4.40},
	{"ByteBazaar", 4.18},
	{"QuickKeys24", 3.87},
}

var games = []game{
	{
		slug: "elden-ring", name: "Elden Ring", steamAppID: 1245620,
		description: "An open-world action RPG from FromSoftware. Explore the Lands Between, face punishing bosses and build your character your way.",
		releaseDate: "2022-02-25", developer: "FromSoftware", publisher: "Bandai Namco Entertainment",
		genres: []string{"Action", "RPG", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 10}, {"steam", "europe", 5999, 6}, {"xbox", "global", 5999, 4}, {"psn", "europe", 5999, 3}},
	},
	{
		slug: "elden-ring-shadow-of-the-erdtree", name: "Elden Ring: Shadow of the Erdtree", steamAppID: 2778580,
		description: "The expansion for Elden Ring. Travel to the Land of Shadow with new weapons, spells and bosses.",
		releaseDate: "2024-06-21", developer: "FromSoftware", publisher: "Bandai Namco Entertainment",
		genres: []string{"Action", "RPG"}, typ: "dlc", landscape: true,
		editions: []edition{{"steam", "global", 3999, 5}},
	},
	{
		slug: "cyberpunk-2077", name: "Cyberpunk 2077", steamAppID: 1091500,
		description: "An open-world RPG set in Night City, a megalopolis obsessed with power, glamour and body modification.",
		releaseDate: "2020-12-10", developer: "CD PROJEKT RED", publisher: "CD PROJEKT RED",
		genres: []string{"RPG", "Open World", "Sci-fi"}, typ: "game",
		editions: []edition{{"gog", "global", 5999, 7}, {"steam", "global", 5999, 8}, {"xbox", "europe", 5999, 3}},
	},
	{
		slug: "cyberpunk-2077-phantom-liberty", name: "Cyberpunk 2077: Phantom Liberty", steamAppID: 2138330,
		description: "A spy-thriller expansion for Cyberpunk 2077 set in Dogtown, a new district of Night City.",
		releaseDate: "2023-09-26", developer: "CD PROJEKT RED", publisher: "CD PROJEKT RED",
		genres: []string{"RPG", "Sci-fi"}, typ: "dlc", landscape: true,
		editions: []edition{{"steam", "global", 2999, 4}},
	},
	{
		slug: "red-dead-redemption-2", name: "Red Dead Redemption 2", steamAppID: 1174180,
		description: "An epic tale of life in America's unforgiving heartland, following outlaw Arthur Morgan and the Van der Linde gang.",
		releaseDate: "2019-12-05", developer: "Rockstar Games", publisher: "Rockstar Games",
		genres: []string{"Action", "Adventure", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 9}, {"xbox", "global", 5999, 4}},
	},
	{
		slug: "grand-theft-auto-v", name: "Grand Theft Auto V", steamAppID: 271590,
		description: "Three criminals, one city. The story mode and Grand Theft Auto Online in the sprawling Los Santos.",
		releaseDate: "2015-04-14", developer: "Rockstar North", publisher: "Rockstar Games",
		genres: []string{"Action", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 2999, 10}, {"steam", "europe", 2999, 7}, {"psn", "europe", 3999, 4}},
	},
	{
		slug: "the-witcher-3-wild-hunt", name: "The Witcher 3: Wild Hunt", steamAppID: 292030,
		description: "Play as Geralt of Rivia, a monster hunter searching for his adopted daughter in a war-torn open world.",
		releaseDate: "2015-05-18", developer: "CD PROJEKT RED", publisher: "CD PROJEKT RED",
		genres: []string{"RPG", "Open World", "Fantasy"}, typ: "game",
		editions: []edition{{"gog", "global", 2999, 6}, {"steam", "global", 2999, 5}},
	},
	{
		slug: "baldurs-gate-3", name: "Baldur's Gate 3", steamAppID: 1086940,
		description: "A story-rich party RPG set in the Dungeons & Dragons universe, where every choice shapes your adventure.",
		releaseDate: "2023-08-03", developer: "Larian Studios", publisher: "Larian Studios",
		genres: []string{"RPG", "Turn-based", "Fantasy"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 9}, {"gog", "global", 5999, 4}},
	},
	{
		slug: "hogwarts-legacy", name: "Hogwarts Legacy", steamAppID: 990080,
		description: "An open-world action RPG set in the 1800s wizarding world. Attend Hogwarts and uncover a hidden truth.",
		releaseDate: "2023-02-10", developer: "Avalanche Software", publisher: "Warner Bros. Games",
		genres: []string{"Action", "RPG", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 6}, {"steam", "europe", 5999, 4}, {"xbox", "north_america", 5999, 2}},
	},
	{
		slug: "black-myth-wukong", name: "Black Myth: Wukong", steamAppID: 2358720,
		description: "An action RPG rooted in Chinese mythology. Play as the Destined One and face the legends of Journey to the West.",
		releaseDate: "2024-08-20", developer: "Game Science", publisher: "Game Science",
		genres: []string{"Action", "RPG"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 7}},
	},
	{
		slug: "helldivers-2", name: "Helldivers 2", steamAppID: 553850,
		description: "A co-op third-person shooter. Join the Helldivers and spread managed democracy across the galaxy.",
		releaseDate: "2024-02-08", developer: "Arrowhead Game Studios", publisher: "PlayStation Publishing",
		genres: []string{"Shooter", "Co-op"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 6}, {"psn", "europe", 3999, 3}},
	},
	{
		slug: "god-of-war", name: "God of War", steamAppID: 1593500,
		description: "Kratos and his son Atreus journey through the realms of Norse mythology in this cinematic action adventure.",
		releaseDate: "2022-01-14", developer: "Santa Monica Studio", publisher: "PlayStation PC",
		genres: []string{"Action", "Adventure"}, typ: "game",
		editions: []edition{{"steam", "global", 4999, 5}},
	},
	{
		slug: "ghost-of-tsushima", name: "Ghost of Tsushima Director's Cut", steamAppID: 2215430,
		description: "Samurai Jin Sakai fights to free Tsushima island from the first Mongol invasion of Japan.",
		releaseDate: "2024-05-16", developer: "Sucker Punch Productions", publisher: "PlayStation Publishing",
		genres: []string{"Action", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 4}},
	},
	{
		slug: "marvels-spider-man-remastered", name: "Marvel's Spider-Man Remastered", steamAppID: 1817070,
		description: "Swing through Marvel's New York as an experienced Peter Parker in this open-world superhero story.",
		releaseDate: "2022-08-12", developer: "Insomniac Games", publisher: "PlayStation PC",
		genres: []string{"Action", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 4}},
	},
	{
		slug: "resident-evil-4", name: "Resident Evil 4", steamAppID: 2050650,
		description: "A remake of the 2005 survival horror classic. Leon S. Kennedy searches for the president's kidnapped daughter.",
		releaseDate: "2023-03-24", developer: "CAPCOM", publisher: "CAPCOM",
		genres: []string{"Horror", "Action"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 5}, {"steam", "europe", 3999, 3}},
	},
	{
		slug: "resident-evil-village", name: "Resident Evil Village", steamAppID: 1196590,
		description: "Ethan Winters searches for his daughter in a mysterious European village full of horrors.",
		releaseDate: "2021-05-07", developer: "CAPCOM", publisher: "CAPCOM",
		genres: []string{"Horror", "Action"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 3}},
	},
	{
		slug: "monster-hunter-world", name: "Monster Hunter: World", steamAppID: 582010,
		description: "Hunt huge monsters in a living ecosystem, alone or with up to three friends, and craft gear from what you catch.",
		releaseDate: "2018-08-09", developer: "CAPCOM", publisher: "CAPCOM",
		genres: []string{"Action", "Co-op"}, typ: "game",
		editions: []edition{{"steam", "global", 2999, 3}},
	},
	{
		slug: "lies-of-p", name: "Lies of P", steamAppID: 1627720,
		description: "A souls-like inspired by Pinocchio. Fight through the fallen city of Krat as a puppet seeking to become human.",
		releaseDate: "2023-09-19", developer: "ROUND8 Studio", publisher: "NEOWIZ",
		genres: []string{"Action", "RPG"}, typ: "game",
		editions: []edition{{"steam", "global", 4999, 3}},
	},
	{
		slug: "sekiro-shadows-die-twice", name: "Sekiro: Shadows Die Twice", steamAppID: 814380,
		description: "Carve your own path to vengeance as a shinobi in late-1500s Sengoku Japan.",
		releaseDate: "2019-03-22", developer: "FromSoftware", publisher: "Activision",
		genres: []string{"Action", "Adventure"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 3}},
	},
	{
		slug: "dark-souls-3", name: "Dark Souls III", steamAppID: 374320,
		description: "The final chapter of the Dark Souls series. Fight through a dying world as the Ashen One.",
		releaseDate: "2016-04-12", developer: "FromSoftware", publisher: "Bandai Namco Entertainment",
		genres: []string{"Action", "RPG"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 2}},
	},
	{
		slug: "forza-horizon-5", name: "Forza Horizon 5", steamAppID: 1551360,
		description: "Race across the vibrant open world of Mexico in hundreds of the world's greatest cars.",
		releaseDate: "2021-11-09", developer: "Playground Games", publisher: "Xbox Game Studios",
		genres: []string{"Racing", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 4}, {"xbox", "europe", 5999, 4}},
	},
	{
		slug: "sea-of-thieves", name: "Sea of Thieves", steamAppID: 1172620,
		description: "A pirate adventure with friends. Sail, fight and plunder your way across a shared world.",
		releaseDate: "2020-06-03", developer: "Rare", publisher: "Xbox Game Studios",
		genres: []string{"Adventure", "Co-op"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 3}, {"xbox", "global", 3999, 2}},
	},
	{
		slug: "it-takes-two", name: "It Takes Two", steamAppID: 1426210,
		description: "A co-op only platform adventure about a couple turned into dolls, built for two players.",
		releaseDate: "2021-03-26", developer: "Hazelight Studios", publisher: "Electronic Arts",
		genres: []string{"Adventure", "Co-op"}, typ: "game",
		editions: []edition{{"ea_app", "global", 3999, 4}, {"steam", "global", 3999, 3}},
	},
	{
		slug: "starfield", name: "Starfield", steamAppID: 1716740,
		description: "Bethesda's space RPG. Build a character, explore more than a thousand planets and join Constellation.",
		releaseDate: "2023-09-06", developer: "Bethesda Game Studios", publisher: "Bethesda Softworks",
		genres: []string{"RPG", "Sci-fi", "Open World"}, typ: "game",
		editions: []edition{{"steam", "global", 6999, 2}, {"xbox", "global", 6999, 2}},
	},
	{
		slug: "skyrim-special-edition", name: "The Elder Scrolls V: Skyrim Special Edition", steamAppID: 489830,
		description: "The open-world fantasy epic, remastered with all three official add-ons included.",
		releaseDate: "2016-10-28", developer: "Bethesda Game Studios", publisher: "Bethesda Softworks",
		genres: []string{"RPG", "Open World", "Fantasy"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 4}},
	},
	{
		slug: "fallout-4", name: "Fallout 4", steamAppID: 377160,
		description: "Survive the ruins of post-nuclear Boston as the sole survivor of Vault 111.",
		releaseDate: "2015-11-10", developer: "Bethesda Game Studios", publisher: "Bethesda Softworks",
		genres: []string{"RPG", "Open World", "Post-apocalyptic"}, typ: "game",
		editions: []edition{{"steam", "global", 1999, 3}},
	},
	{
		slug: "doom-eternal", name: "DOOM Eternal", steamAppID: 782330,
		description: "Fast first-person combat. Rip and tear through hordes of demons across dimensions.",
		releaseDate: "2020-03-20", developer: "id Software", publisher: "Bethesda Softworks",
		genres: []string{"Shooter", "Action"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 3}},
	},
	{
		slug: "assassins-creed-valhalla", name: "Assassin's Creed Valhalla", steamAppID: 2208920,
		description: "Lead a Viking clan from Norway to the kingdoms of England as the raider Eivor.",
		releaseDate: "2020-11-10", developer: "Ubisoft Montreal", publisher: "Ubisoft",
		genres: []string{"Action", "RPG", "Open World"}, typ: "game",
		editions: []edition{{"ubisoft", "europe", 5999, 3}, {"ubisoft", "global", 5999, 2}},
	},
	{
		slug: "civilization-vi", name: "Sid Meier's Civilization VI", steamAppID: 289070,
		description: "Build an empire to stand the test of time in the turn-based strategy series.",
		releaseDate: "2016-10-21", developer: "Firaxis Games", publisher: "2K",
		genres: []string{"Strategy", "Turn-based"}, typ: "game",
		editions: []edition{{"steam", "global", 5999, 3}, {"epic", "global", 5999, 1}},
	},
	{
		slug: "palworld", name: "Palworld", steamAppID: 1623730,
		description: "A survival crafting game where you catch creatures called Pals and put them to work.",
		releaseDate: "2024-01-19", developer: "Pocketpair", publisher: "Pocketpair",
		genres: []string{"Survival", "Open World", "Co-op"}, typ: "game",
		editions: []edition{{"steam", "global", 2899, 5}},
	},
	{
		slug: "satisfactory", name: "Satisfactory", steamAppID: 526870,
		description: "A first-person factory building game. Explore an alien planet and automate everything.",
		releaseDate: "2024-09-10", developer: "Coffee Stain Studios", publisher: "Coffee Stain Publishing",
		genres: []string{"Simulation", "Co-op"}, typ: "game",
		editions: []edition{{"steam", "global", 3899, 2}},
	},
	{
		slug: "subnautica", name: "Subnautica", steamAppID: 264710,
		description: "Survive the depths of an alien ocean planet. Build bases and vehicles and uncover what happened.",
		releaseDate: "2018-01-23", developer: "Unknown Worlds Entertainment", publisher: "Unknown Worlds Entertainment",
		genres: []string{"Survival", "Adventure"}, typ: "game",
		editions: []edition{{"steam", "global", 2999, 2}, {"epic", "global", 2999, 1}},
	},
	{
		slug: "stardew-valley", name: "Stardew Valley", steamAppID: 413150,
		description: "Inherit your grandfather's old farm and build a new life in a small countryside town.",
		releaseDate: "2016-02-26", developer: "ConcernedApe", publisher: "ConcernedApe",
		genres: []string{"Simulation", "RPG", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 1399, 6}, {"nintendo", "europe", 1399, 3}},
	},
	{
		slug: "hades", name: "Hades", steamAppID: 1145360,
		description: "A rogue-like dungeon crawler. Defy the god of the dead as you hack and slash out of the Underworld.",
		releaseDate: "2020-09-17", developer: "Supergiant Games", publisher: "Supergiant Games",
		genres: []string{"Action", "Roguelike", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 2450, 4}, {"nintendo", "europe", 2450, 2}},
	},
	{
		slug: "hollow-knight", name: "Hollow Knight", steamAppID: 367520,
		description: "A hand-drawn action adventure through a vast ruined kingdom of insects and heroes.",
		releaseDate: "2017-02-24", developer: "Team Cherry", publisher: "Team Cherry",
		genres: []string{"Metroidvania", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 1499, 4}, {"nintendo", "north_america", 1499, 1}},
	},
	{
		slug: "celeste", name: "Celeste", steamAppID: 504230,
		description: "Help Madeline survive her inner demons on her journey to the top of Celeste Mountain.",
		releaseDate: "2018-01-25", developer: "Maddy Makes Games", publisher: "Maddy Makes Games",
		genres: []string{"Platformer", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 1999, 2}},
	},
	{
		slug: "terraria", name: "Terraria", steamAppID: 105600,
		description: "Dig, fight, explore and build in a 2D sandbox world full of bosses and secrets.",
		releaseDate: "2011-05-16", developer: "Re-Logic", publisher: "Re-Logic",
		genres: []string{"Sandbox", "Adventure", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 999, 5}},
	},
	{
		slug: "dave-the-diver", name: "Dave the Diver", steamAppID: 1868140,
		description: "Explore the Blue Hole by day and run a sushi restaurant by night.",
		releaseDate: "2023-06-28", developer: "MINTROCKET", publisher: "MINTROCKET",
		genres: []string{"Adventure", "Simulation", "Indie"}, typ: "game",
		editions: []edition{{"steam", "global", 1999, 2}},
	},
	{
		slug: "euro-truck-simulator-2", name: "Euro Truck Simulator 2", steamAppID: 227300,
		description: "Drive across Europe as a trucker, deliver cargo and build your own transport company.",
		releaseDate: "2012-10-18", developer: "SCS Software", publisher: "SCS Software",
		genres: []string{"Simulation", "Driving"}, typ: "game",
		editions: []edition{{"steam", "global", 1999, 3}},
	},
	{
		slug: "disco-elysium", name: "Disco Elysium - The Final Cut", steamAppID: 632470,
		description: "A detective RPG. Solve a murder in a city on the edge, as a cop who has forgotten who he is.",
		releaseDate: "2019-10-15", developer: "ZA/UM", publisher: "ZA/UM",
		genres: []string{"RPG", "Story Rich"}, typ: "game",
		editions: []edition{{"steam", "global", 3999, 1}, {"gog", "global", 3999, 1}},
	},
}

// Banner slides. The images, with their text baked in, are served by the
// frontend from /banners/. Each slide opens the product it advertises.
type banner struct {
	title       string
	imageName   string
	productSlug string
}

var banners = []banner{
	{"Elden Ring deal", "elden-ring", "elden-ring-steam-global"},
	{"Cyberpunk 2077 winter deal", "cyberpunk-2077", "cyberpunk-2077-gog-global"},
	{"Baldur's Gate 3: game of the year", "baldurs-gate-3", "baldurs-gate-3-steam-global"},
	{"Helldivers 2: dive together", "helldivers-2", "helldivers-2-steam-global"},
}
