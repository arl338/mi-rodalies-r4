"""Verified public holidays for published Rodalies schedule templates.

This is deliberately not a generic Spanish holiday calculator: a civil holiday
alone is not evidence that a specific train operates. Callers must select the
holiday template only when their PDF explicitly labels it for public holidays.
"""

CHRISTMAS_NOTICE = 'https://rodalies.gencat.cat/ca/detalls/article/12_17_Reduccio_Nadal'
# Dec 8 was verified previously. The Christmas notice expressly specifies
# holiday schedules on Dec 26, Jan 1 and Jan 6, with a special start Dec 25.
# Date-specific train exceptions require separate row-level evidence.
VERIFIED_HOLIDAYS = frozenset({'2026-12-08', '2026-12-25', '2026-12-26',
                               '2027-01-01', '2027-01-06'})


def is_verified_holiday(day):
    return day.isoformat() in VERIFIED_HOLIDAYS


def weekend_template(day):
    """For a PDF whose weekend table explicitly includes public holidays."""
    return 'weekend' if day.weekday() >= 5 or is_verified_holiday(day) else 'weekday'
