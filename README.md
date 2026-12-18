# Start

### Version 11

Starting to embrace hosting my own things so the new start site aims to showcase this.
Shows the state of the server it's hosted on, other coolify projects, time in bst+jst, next events in my calendar (fastmail), currency of gbp to usd,jpy,eur and my wanikani reviews.

Envs required for certain cards:
```
COOLIFY_API_URL="https://coolify.example.com/api/v1"
COOLIFY_API_TOKEN=""

FASTMAIL_CALDAV_USERNAME="you@example.com"
FASTMAIL_CALDAV_PASSWORD=""
FASTMAIL_CALDAV_URL="https://caldav.fastmail.com/dav/calendars/user/you@example.com/calendar-id/"
FASTMAIL_CALENDAR_LIMIT="6"
FASTMAIL_CALENDAR_LOOKAHEAD_DAYS="31"

WANIKANI_API_TOKEN=""
```

The server card detects CPU temperatures from Linux thermal zones and hwmon.
Containers still need access to the host's sensor files. If `/sys` is not
exposed to the app, mount the host's `/sys` read-only at `/host/sys` and set
`SYSTEM_TEMPERATURE_ROOT="/host/sys"`. To force a particular sensor, set
`SYSTEM_TEMPERATURE_PATH` to its `temp*_input` or thermal-zone `temp` file.
Virtual servers may not expose physical temperature sensors at all.

I use helium so set your newtab page by pointing `helium://flags/#custom-ntp` to whereever you are hosting this.

Built with codex, probably going to design with claude _later_
