package catalog

// Activation is what a buyer needs to know to use a key. It depends only on
// the product's platform, region and type, so it lives in code, not in the database.
type Activation struct {
	RegionNote string   `json:"regionNote"`
	Steps      []string `json:"steps"`
	// Notice is a warning to read before buying, if there is one.
	Notice string `json:"notice,omitempty"`
}

var regionNotes = map[string]string{
	"global":         "Activates in any country",
	"europe":         "Activates only in Europe",
	"north_america":  "Activates only in North America",
	"united_kingdom": "Activates only in the United Kingdom",
}

var activationSteps = map[string][]string{
	"steam": {
		"Open the Steam app and sign in.",
		"In the Games menu, choose “Activate a Product on Steam…”.",
		"Accept the agreement and enter your key.",
		"The product is now in your Steam library, ready to install.",
	},
	"epic": {
		"Sign in to your account on epicgames.com.",
		"Open the account menu and choose “Redeem Code”.",
		"Enter your key and confirm.",
		"Find the product in the Epic Games Launcher library.",
	},
	"gog": {
		"Go to gog.com/redeem and sign in.",
		"Enter your key and confirm.",
		"Find the product in your GOG library.",
	},
	"ea_app": {
		"Open the EA app and sign in.",
		"Open the menu and choose “Redeem code”.",
		"Enter your key and confirm.",
		"Find the product in your EA app library.",
	},
	"ubisoft": {
		"Open Ubisoft Connect and sign in.",
		"Open the menu and choose “Activate a key”.",
		"Enter your key and confirm.",
		"Find the product in your Ubisoft Connect library.",
	},
	"xbox": {
		"Go to redeem.microsoft.com and sign in with your Microsoft account.",
		"Enter your key and confirm.",
		"Find the product in “My games & apps” on your console.",
	},
	"psn": {
		"Open PlayStation Store and sign in.",
		"Open your profile menu and choose “Redeem Code”.",
		"Enter your key and confirm.",
		"Find the product in your game library.",
	},
	"nintendo": {
		"Open Nintendo eShop on your console and pick your account.",
		"Choose “Enter Code”.",
		"Enter your key and confirm.",
		"The download starts on your console.",
	},
}

// ActivationFor says how and where a key of this platform, region and type is used.
func ActivationFor(platform, region, typ string) Activation {
	a := Activation{RegionNote: regionNotes[region], Steps: activationSteps[platform]}
	if a.Steps == nil {
		a.Steps = []string{}
	}
	if typ == "dlc" {
		a.Notice = "This is downloadable content. You need the base game on " + PlatformLabel(platform) + " to use it."
	}
	return a
}
