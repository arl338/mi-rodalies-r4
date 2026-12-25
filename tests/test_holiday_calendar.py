"""Verify official template selection and distinguish unknown regional calendars."""
from datetime import date
from pathlib import Path
import sys
import unittest
from collections import Counter

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import service_calendar
import official_r1, official_r4, official_rl3, official_supplement, official_regional

class CalendarTests(unittest.TestCase):
    def test_calendar_dates(self):
        for day in ['2026-12-08','2026-12-25','2026-12-26','2027-01-01','2027-01-06']:
            self.assertTrue(service_calendar.is_verified_holiday(date.fromisoformat(day)), day)
            self.assertEqual(service_calendar.weekend_template(date.fromisoformat(day)), 'weekend')
        for day in ['2026-12-24','2026-12-31','2027-01-04','2027-01-05','2027-01-07']:
            self.assertFalse(service_calendar.is_verified_holiday(date.fromisoformat(day)), day)
            self.assertEqual(service_calendar.weekend_template(date.fromisoformat(day)), 'weekday')
        for day in ['2026-12-27','2027-01-02','2027-01-03']:
            self.assertFalse(service_calendar.is_verified_holiday(date.fromisoformat(day)))
            self.assertEqual(service_calendar.weekend_template(date.fromisoformat(day)), 'weekend')

    def test_published_holiday_templates(self):
        weekday=date(2027,1,4)
        regular_weekend=date(2027,1,3)
        for module in (official_r1,official_r4,official_rl3,official_supplement):
            ref=module.load_reference()
            def counts(day):
                return Counter(x['l'] for x in module.materialize_day(day,ref))
            weekend=counts(regular_weekend)
            for day in (date(2026,12,25),date(2027,1,1),date(2027,1,6)):
                observed=counts(day)
                if module is official_supplement:
                    # R17 non-daily templates are not holiday-verified.
                    for line in ('RL4','RG1','RT1','RT2'):
                        self.assertEqual(observed[line], weekend[line], (day,line))
                    self.assertLessEqual(observed['R17'],weekend['R17'])
                elif module is official_r1 and day==date(2026,12,25):
                    self.assertEqual(observed['R1'],weekend['R1']-5)
                else:
                    self.assertEqual(observed,weekend,(day,module.__name__))
            self.assertNotEqual(counts(weekday),weekend,module.__name__)

    def test_r4_weekday_terrassa_est_0433_not_holiday(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        tz=ZoneInfo('Europe/Madrid')
        def weekday_journey(day):
            journeys=official_r4.materialize_day(day,official_r4.load_reference())
            for train in journeys:
                for i,(code,_arr,dep) in enumerate(train['s']):
                    if code=='78710' and datetime.fromtimestamp(dep,tz).strftime('%H:%M')=='04:33' and any(stop[0]=='78805' for stop in train['s'][i+1:]):
                        return True
            return False
        self.assertTrue(weekday_journey(date(2027,1,4)))
        for day in (date(2027,1,1),date(2027,1,6)):
            self.assertFalse(weekday_journey(day),day)

    def test_regional_holidays_do_not_assert_unknown_pdf_operation(self):
        ref=official_regional.load_reference()
        for day in (date(2026,12,25),date(2027,1,1),date(2027,1,6)):
            rows=official_regional.materialize_day(day,ref)
            self.assertEqual({(x['l'],x['n']) for x in rows},
                             {('R11',n) for n in official_regional.CHRISTMAS_R11_HOLIDAY_TRAINS})
            self.assertTrue(all(x['source_sha256']==official_regional.CHRISTMAS_R11_SHA256 for x in rows))
        sunday=official_regional.materialize_day(date(2027,1,3),ref)
        self.assertNotIn(('R11','15902'),{(x['l'],x['n']) for x in sunday})
        saturday=official_regional.materialize_day(date(2027,1,2),ref)
        self.assertIn(('R11','15902'),{(x['l'],x['n']) for x in saturday})
        self.assertEqual(official_regional.materialize_day(date(2026,12,8),ref),[])
        for day in (date(2026,12,27),date(2027,1,4)):
            self.assertTrue(official_regional.materialize_day(day,ref))

if __name__=='__main__': unittest.main()
