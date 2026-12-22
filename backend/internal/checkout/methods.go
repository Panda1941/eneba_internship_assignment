package checkout

// Method is a way to pay that the buyer can choose before going to Stripe.
type Method struct {
	// ID is Stripe's name for it.
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	// TestHint says how to get through Stripe's test mode with it.
	TestHint string `json:"testHint"`
}

// Methods are the options on the checkout page. Each must be switched on in the
// Stripe dashboard. Keep to ones that confirm at once: with a slow one, such as
// a SEPA debit, the money can arrive days after the reservation has run out.
var Methods = []Method{
	{
		ID: "card", Name: "Credit or debit card",
		Description: "Visa, Mastercard or Maestro, also through Apple Pay or Google Pay",
		TestHint:    "Use the test card 4242 4242 4242 4242 with any future date and any security code.",
	},
	{
		ID: "klarna", Name: "Klarna",
		Description: "Pay now or later, depending on your country",
		TestHint:    "Klarna's own test page asks for a phone number, any 6-digit code and a made-up name and address. A card is quicker.",
	},
	{
		ID: "bancontact", Name: "Bancontact",
		Description: "For bank accounts in Belgium",
		TestHint:    "Stripe opens a test page where you choose whether the payment succeeds.",
	},
	{
		ID: "eps", Name: "EPS",
		Description: "For bank accounts in Austria",
		TestHint:    "Stripe opens a test page where you choose whether the payment succeeds.",
	},
}
