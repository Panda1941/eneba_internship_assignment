package catalog

// Settings are the visitor's choices in the settings dialog. The API sends the
// options so that adding a country or currency never needs a frontend change.
type Settings struct {
	// Countries starts with the default one.
	Countries  []Country  `json:"countries"`
	Currencies []Currency `json:"currencies"`
	RatesDate  string     `json:"ratesDate"`
}

type Country struct {
	Code string `json:"code"`
	Name string `json:"name"`
	// Regions are the product regions whose keys activate in this country.
	Regions []string `json:"regions"`
}

type Currency struct {
	Code string `json:"code"`
	Name string `json:"name"`
	// Rate is how much of this currency one euro buys.
	Rate float64 `json:"rate"`
}

var (
	inEurope       = []string{"global", "europe"}
	inBritain      = []string{"global", "europe", "united_kingdom"}
	inNorthAmerica = []string{"global", "north_america"}
)

// StoreSettings holds fixed rates: converted prices are for display only and
// checkout charges euros. Rates are the European Central Bank's of RatesDate.
var StoreSettings = Settings{
	Countries: []Country{
		{"LT", "Lithuania", inEurope},
		{"EE", "Estonia", inEurope},
		{"FR", "France", inEurope},
		{"DE", "Germany", inEurope},
		{"IT", "Italy", inEurope},
		{"LV", "Latvia", inEurope},
		{"NL", "Netherlands", inEurope},
		{"PL", "Poland", inEurope},
		{"GB", "United Kingdom", inBritain},
		{"US", "United States", inNorthAmerica},
	},
	Currencies: []Currency{
		{"EUR", "Euro", 1},
		{"USD", "US dollar", 1.0690},
		{"GBP", "British pound", 0.83609},
		{"PLN", "Polish złoty", 4.4338},
	},
	RatesDate: "2026-12-22",
}
