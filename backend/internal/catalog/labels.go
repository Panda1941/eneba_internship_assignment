package catalog

// Display names for the values the products table allows (its CHECK
// constraints). The order here is the order the category row shows them in.

type option struct {
	value string
	label string
}

var types = []option{
	{"game", "Games"},
	{"dlc", "DLCs"},
	{"gift_card", "Gift cards"},
	{"subscription", "Subscriptions"},
}

var platforms = []option{
	{"steam", "Steam"},
	{"epic", "Epic Games"},
	{"gog", "GOG"},
	{"ea_app", "EA app"},
	{"ubisoft", "Ubisoft Connect"},
	{"xbox", "Xbox"},
	{"psn", "PlayStation"},
	{"nintendo", "Nintendo"},
}

var regions = []option{
	{"global", "GLOBAL"},
	{"europe", "EUROPE"},
	{"north_america", "NORTH AMERICA"},
	{"united_kingdom", "UNITED KINGDOM"},
}

func TypeLabel(value string) string     { return label(types, value) }
func PlatformLabel(value string) string { return label(platforms, value) }
func RegionLabel(value string) string   { return label(regions, value) }

// label falls back to the raw value, so a value added to the schema but not
// here still shows up instead of disappearing.
func label(options []option, value string) string {
	for _, o := range options {
		if o.value == value {
			return o.label
		}
	}
	return value
}
