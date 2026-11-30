# Google Sheets templates: a guide for department staff

UniPortal shows students the timetable, academic calendar, staff contacts, modules, clubs and documents that your department already keeps in Google Sheets. You keep editing your sheets exactly as now. Every morning at 06:00 UniPortal copies them into the portal. It only reads your sheet; it never changes it.

For this to work, each sheet needs the column headings and cell formats below. This guide matches the rules in the code (`src/sync/datasets.ts` and `src/sync/parse.ts`). The same column list is shown at the bottom of the portal's **Google Sheets sync** page (`/admin/sync`).

## The six rules

1. **Headings go in row 1.** One heading per column, data from row 2 down. Empty rows are ignored.
2. **Every row needs its own ID** that never changes, in the ID column (for example `session_id`). UniPortal matches rows by this ID, never by row number, so you can sort, insert and move rows freely. Do not reuse an ID for a different thing, and do not change an existing ID: that makes a new record. IDs are not case-sensitive, and if two rows share an ID the second one is skipped.
3. **Heading spelling is flexible.** Capitals, spaces and underscores do not matter, so `Start Time`, `start time` and `start_time` are the same. Some columns also accept other names (listed below as "also accepted"). Columns UniPortal does not know are ignored, so your own notes columns are fine.
4. **Some columns are required.** If a required **heading** is missing, nothing from that sheet is imported until it is fixed. If a required **cell** is empty, only that row is skipped.
5. **Empty means empty.** A blank cell, `N/A`, `NA`, `-`, `TBC`, `TBA` or `none` all count as empty.
6. **Deleting a row does not delete it from the portal.** UniPortal reports it as "no longer in the sheet" so an admin can check. To cancel a class, set its `status` to `cancelled` instead of deleting the row.

## Cell formats

| Kind | Accepted | Not accepted |
|---|---|---|
| Date | `2026-12-08`, `08/12/2026` (day first), `8 Dec 2026`, `8-Dec-26` | `12/08/2026` meaning 8 December (US order is read as 12 August) |
| Time | `08:30`, `8.30`, `8:30 AM`, `1:30pm`, `1330` | `half eight`, `13:75` |
| Day | `Mon`, `Monday`, `TUE`, `Weds` (the first three letters count) | `M`, `W`, `Th` |
| Whole number | `120`, `1,200` | `120.5`, `about 100` |
| Link | Starts with `https://` or `http://` | `drive.google.com/...` without `https://` |
| Email | `name@iit.ac.lk` | `name at iit` |
| List | Values separated by commas, semicolons or new lines: `B1, B2; B3` | |

## Which sheet comes first

Some sheets refer to IDs from other sheets. For example, a timetable row names a `group_id`, which must already exist in the Groups sheet. UniPortal syncs in this order:

**Programmes → Batches → Groups → Staff → Modules → Timetable → Calendar → Batch reps → Clubs → Documents**

If a row refers to an ID that does not exist yet, that row is skipped with a message such as *No group with ID "G9". Add it to the group sheet first, or fix the ID.* Fix the ID or add the missing record, and it imports on the next run.

**Department codes** (`department_code` columns) are short codes such as `SOC`, `SRU` or `REG` that a system admin sets up once in the portal. Ask them for the list.

## The templates

In each table, **bold** columns are required. The first column is the ID.

### Programmes

| Column | Also accepted | What to put |
|---|---|---|
| **programme_id** | | Your own stable ID, e.g. `BSC-CS` |
| **name** | programme, programme_name | `BSc (Hons) Computer Science` |
| **level** | | e.g. `Undergraduate`, `Foundation` |
| **awarding_body** | awarding_university, university | `IIT`, `Westminster` (or `UoW`), `RGU` (or `Robert Gordon University`) |
| department_code | department, school | e.g. `SOC` |
| student_count | students | Whole number |

### Batches

| Column | Also accepted | What to put |
|---|---|---|
| **batch_id** | | e.g. `CS-2026-Y2` |
| **programme_id** | | An ID from the Programmes sheet |
| **name** | batch, batch_name | e.g. `CS Year 2 2026/27` |
| **year_of_study** | year | Whole number, e.g. `2` |
| **academic_year** | | e.g. `2026/27` |
| student_count | students | Whole number |

### Groups

| Column | Also accepted | What to put |
|---|---|---|
| **group_id** | | e.g. `CS-2026-Y2-G1` |
| **batch_id** | | An ID from the Batches sheet |
| **group_code** | group, code | e.g. `G1` |
| level | | Free text |
| student_count | students | Whole number |

### Staff contacts

| Column | Also accepted | What to put |
|---|---|---|
| **staff_id** | | e.g. `STF-001` |
| **name** | | `Dr. A. Perera` |
| **email** | | Must be an `@iit.ac.lk` address |
| title | role, designation | e.g. `Senior Lecturer` |
| phone | contact_number | Free text |
| department_code | department | e.g. `SOC` |

### Modules

| Column | Also accepted | What to put |
|---|---|---|
| **module_id** | | e.g. `MOD-5COSC001` |
| **code** | module_code | Module code, e.g. `5COSC001C`. The Timetable and Calendar sheets refer to modules by this code. |
| **name** | module_name, module | Module title |
| credits | | Whole number |
| length | duration | e.g. `Full year`, `Semester 1` |
| type | | e.g. `Core`, `Optional` |
| leader_staff_id | module_leader | A `staff_id` from the Staff sheet |
| assessment | assessment_weighting | Components and weights adding up to 100, e.g. `Coursework 50; Exam 50` or `CW 60%, Exam 40%` |
| delivery_plan_url | delivery_plan | Link |
| handbook_url | handbook | Link |
| batch_ids | batches | Batch IDs that take this module, separated by commas, e.g. `CS-2026-Y2, SE-2026-Y2` |

### Timetable

| Column | Also accepted | What to put |
|---|---|---|
| **session_id** | | One ID per weekly session, e.g. `TT-0001` |
| **module_code** | module | A module `code` from the Modules sheet |
| **group_id** | group | A `group_id` from the Groups sheet |
| **day** | | `Monday` to `Sunday` |
| **start** | start_time, from | Time, e.g. `08:30` |
| **end** | end_time, to | Time, must be after the start |
| room | venue, location | e.g. `GP-3L-01`, `Online` |
| lecturer_staff_id | lecturer | A `staff_id` from the Staff sheet |
| session_type | type | e.g. `Lecture`, `Tutorial`, `Lab` |
| status | | `scheduled` (also `on time`, `ok`), `cancelled`, `online` (also `moved online`). Empty means scheduled. |
| status_note | note, notes | Shown to students, e.g. `Moved to Thursday this week` |

### Academic calendar

| Column | Also accepted | What to put |
|---|---|---|
| **event_id** | | e.g. `CAL-2026-001` |
| **title** | event | e.g. `Semester 1 exams` |
| **type** | | `term` (or `semester`), `exam` (or `exams`), `holiday`, `deadline` (or `submission`), `event` |
| **start_date** | date, from | Date |
| end_date | to | Date, not before the start. Leave empty for one-day events. |
| **academic_year** | | e.g. `2026/27` |
| programme_id | | Fill in to show the event only to that programme |
| module_code | | Fill in to show the event only to batches taking that module (the `batch_ids` in the Modules sheet), e.g. a coursework deadline. Leave both this and `programme_id` empty to show it to everyone. |

### Batch representatives

| Column | Also accepted | What to put |
|---|---|---|
| **rep_id** | | e.g. `REP-001` |
| **batch_id** | | A `batch_id` from the Batches sheet |
| **name** | | Student's name |
| phone | contact_number | Free text |
| email | contact_email | Any email address |

### Clubs and societies

| Column | Also accepted | What to put |
|---|---|---|
| **club_id** | | e.g. `CLUB-ROBOTICS` |
| **name** | club, club_name | Club name |
| overview | description | A short description |
| contact_email | | Committee email |
| member_count | members | Whole number |
| signup_url | signup_link, sign_up_link | Link to the sign-up form |

### Policies, handbooks and forms

| Column | Also accepted | What to put |
|---|---|---|
| **document_id** | | e.g. `DOC-ACAD-REGS` |
| **title** | | Document title |
| **category** | | `IIT` or `Westminster` (or `UoW`) |
| **kind** | type | `policy`, `handbook`, `form` or `guide` |
| **file_url** | link, file | Link to the file. Make sure students can open it (for example, Drive sharing set to anyone at IIT with the link). |
| version | | e.g. `v3, Sept 2026` |
| department_code | department | e.g. `REG` |

## Getting your sheet connected

1. Share the sheet with the UniPortal service account email as a **Viewer**. Your system admin will give you the address. You do not need to make the sheet public.
2. Tell the admin the sheet link, which tab to read (for example `Timetable`), and your email as the sheet owner.
3. The admin connects it on `/admin/sync` and runs it once while you watch the result.

If you prefer not to connect a sheet, an admin can upload it as a CSV file (File > Download > Comma-separated values) on the same page. The same template rules apply, and the file must be under 5 MB.

## When rows are rejected

After each run the admin page shows the result:

- **Succeeded**: everything imported.
- **Partial**: good rows imported, some rows skipped.
- **Failed**: nothing was saved, usually because a required heading is missing or the sheet could not be read.

The admin can download an **issues list** (a CSV with the row number, column, the value found and the problem) and send it to you. Fix those cells in your sheet; the next run picks them up. You do not need to re-enter rows that already imported.

Your IT team may have set the portal to reject the whole sheet if any row is bad, instead of skipping bad rows. In that case nothing from the sheet updates until every listed problem is fixed.

Every change a sync makes is recorded in the portal's audit log with the run that made it, so admins can see when and why a value changed.
