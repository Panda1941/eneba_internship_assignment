package httpapi

import (
	"reflect"
	"strings"
	"testing"
)

func TestParseIDs(t *testing.T) {
	if got, err := parseIDs("3,1"); err != nil || !reflect.DeepEqual(got, []int64{3, 1}) {
		t.Errorf("parseIDs(3,1) = %v, %v", got, err)
	}
	tooMany := strings.Repeat("1,", maxOfferIDs) + "1"
	for _, bad := range []string{"", "x", "1,", "0", "-1", "1;2", "99999999999999999999", tooMany} {
		if got, err := parseIDs(bad); err == nil {
			t.Errorf("parseIDs(%q) = %v, want an error", bad, got)
		}
	}
}
