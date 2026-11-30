/**
 * Template for each dataset: which columns a sheet must have, how each cell is
 * parsed, and how references to other records (by their stable IDs) are resolved.
 * Column names are matched after headerKey(), so "Start Time" matches start_time.
 */
import type { PgTable } from "drizzle-orm/pg-core";
import { schema as s } from "@/db";
import type { Dataset } from "@/db/schema";
import * as p from "./parse";

export type Cell = unknown;
export type Column = {
  required?: boolean;
  parse: (v: Cell) => unknown;
  /** Other header spellings seen in real sheets. */
  aliases?: string[];
  help?: string;
};

export type RefMaps = {
  departmentsByCode: Map<string, string>;
  programmesByExt: Map<string, string>;
  batchesByExt: Map<string, string>;
  groupsByExt: Map<string, string>;
  staffByExt: Map<string, string>;
  modulesByCode: Map<string, string>;
};

/** Thrown while resolving a reference, pointing at the column to fix. */
export class RefError extends Error {
  constructor(public column: string, message: string) {
    super(message);
  }
}

export type DatasetDef = {
  label: string;
  table: PgTable & { externalId: unknown; id: unknown };
  idColumn: string;
  columns: Record<string, Column>;
  /** Turn parsed cells into column values for the table (excluding externalId). */
  toRecord: (row: Record<string, unknown>, refs: RefMaps) => Record<string, unknown>;
  /** Many-to-many links written after the record (modules → batches). */
  links?: (row: Record<string, unknown>, refs: RefMaps) => { batchIds: string[] };
};

const ref = (map: Map<string, string>, column: string, what: string) => (v: unknown) => {
  if (v === null || v === undefined) return null;
  const id = map.get(String(v).toLowerCase());
  if (!id) throw new RefError(column, `No ${what} with ID "${v}". Add it to the ${what} sheet first, or fix the ID.`);
  return id;
};
const req = <T>(v: T | null) => v as T;

const awarding = p.oneOf({ iit: "iit", westminster: "westminster", uow: "westminster", "university of westminster": "westminster", rgu: "rgu", "robert gordon university": "rgu" } as const, "awarding body");
const sessionStatus = p.oneOf({ scheduled: "scheduled", "on time": "scheduled", ok: "scheduled", cancelled: "cancelled", canceled: "cancelled", online: "online", "moved online": "online" } as const, "status");
const calKind = p.oneOf({ term: "term", semester: "term", exam: "exam", exams: "exam", holiday: "holiday", deadline: "deadline", submission: "deadline", event: "event" } as const, "type");
const docCategory = p.oneOf({ iit: "iit", westminster: "westminster", uow: "westminster" } as const, "category");
const docKind = p.oneOf({ policy: "policy", handbook: "handbook", form: "form", guide: "guide" } as const, "kind");
const iitEmail = (v: unknown) => {
  const e = p.email(v);
  if (e && !e.endsWith("@iit.ac.lk")) throw new p.ParseError(`"${e}" is not an @iit.ac.lk address`);
  return e;
};

export const DATASET_DEFS: Record<Dataset, DatasetDef> = {
  programmes: {
    label: "Programmes",
    table: s.programmes,
    idColumn: "programme_id",
    columns: {
      programme_id: { required: true, parse: p.text },
      name: { required: true, parse: p.text, aliases: ["programme", "programme_name"] },
      level: { required: true, parse: p.text },
      awarding_body: { required: true, parse: awarding, aliases: ["awarding_university", "university"] },
      department_code: { parse: p.text, aliases: ["department", "school"] },
      student_count: { parse: p.int, aliases: ["students"] },
    },
    toRecord: (r, refs) => ({
      name: r.name,
      level: r.level,
      awardingBody: r.awarding_body,
      departmentId: ref(refs.departmentsByCode, "department_code", "department")(r.department_code),
      studentCount: r.student_count,
    }),
  },
  batches: {
    label: "Batches",
    table: s.batches,
    idColumn: "batch_id",
    columns: {
      batch_id: { required: true, parse: p.text },
      programme_id: { required: true, parse: p.text },
      name: { required: true, parse: p.text, aliases: ["batch", "batch_name"] },
      year_of_study: { required: true, parse: p.int, aliases: ["year"] },
      academic_year: { required: true, parse: p.text },
      student_count: { parse: p.int, aliases: ["students"] },
    },
    toRecord: (r, refs) => ({
      programmeId: ref(refs.programmesByExt, "programme_id", "programme")(r.programme_id),
      name: r.name,
      yearOfStudy: r.year_of_study,
      academicYear: r.academic_year,
      studentCount: r.student_count,
    }),
  },
  groups: {
    label: "Groups",
    table: s.groups,
    idColumn: "group_id",
    columns: {
      group_id: { required: true, parse: p.text },
      batch_id: { required: true, parse: p.text },
      group_code: { required: true, parse: p.text, aliases: ["group", "code"] },
      level: { parse: p.text },
      student_count: { parse: p.int, aliases: ["students"] },
    },
    toRecord: (r, refs) => ({
      batchId: ref(refs.batchesByExt, "batch_id", "batch")(r.batch_id),
      code: r.group_code,
      level: r.level,
      studentCount: r.student_count,
    }),
  },
  staff: {
    label: "Staff contacts",
    table: s.staff,
    idColumn: "staff_id",
    columns: {
      staff_id: { required: true, parse: p.text },
      name: { required: true, parse: p.text },
      email: { required: true, parse: iitEmail },
      title: { parse: p.text, aliases: ["role", "designation"] },
      phone: { parse: p.text, aliases: ["contact_number"] },
      department_code: { parse: p.text, aliases: ["department"] },
    },
    toRecord: (r, refs) => ({
      name: r.name,
      email: r.email,
      title: r.title,
      phone: r.phone,
      departmentId: ref(refs.departmentsByCode, "department_code", "department")(r.department_code),
    }),
  },
  modules: {
    label: "Modules",
    table: s.modules,
    idColumn: "module_id",
    columns: {
      module_id: { required: true, parse: p.text },
      code: { required: true, parse: p.text, aliases: ["module_code"] },
      name: { required: true, parse: p.text, aliases: ["module_name", "module"] },
      credits: { parse: p.int },
      length: { parse: p.text, aliases: ["duration"] },
      type: { parse: p.text },
      leader_staff_id: { parse: p.text, aliases: ["module_leader"] },
      assessment: { parse: p.weighting, aliases: ["assessment_weighting"], help: 'e.g. "Coursework 50; Exam 50"' },
      delivery_plan_url: { parse: p.url, aliases: ["delivery_plan"] },
      handbook_url: { parse: p.url, aliases: ["handbook"] },
      batch_ids: { parse: p.list, aliases: ["batches"], help: "comma-separated batch IDs" },
    },
    toRecord: (r, refs) => ({
      code: r.code,
      name: r.name,
      credits: r.credits,
      length: r.length,
      type: r.type,
      leaderStaffId: ref(refs.staffByExt, "leader_staff_id", "staff member")(r.leader_staff_id),
      assessmentWeighting: r.assessment,
      deliveryPlanUrl: r.delivery_plan_url,
      handbookUrl: r.handbook_url,
    }),
    links: (r, refs) => ({
      batchIds: (r.batch_ids as string[]).map((b) => req(ref(refs.batchesByExt, "batch_ids", "batch")(b))),
    }),
  },
  timetable: {
    label: "Timetable",
    table: s.timetableEntries,
    idColumn: "session_id",
    columns: {
      session_id: { required: true, parse: p.text },
      module_code: { required: true, parse: p.text, aliases: ["module"] },
      group_id: { required: true, parse: p.text, aliases: ["group"] },
      day: { required: true, parse: p.weekday },
      start: { required: true, parse: p.time, aliases: ["start_time", "from"] },
      end: { required: true, parse: p.time, aliases: ["end_time", "to"] },
      room: { parse: p.text, aliases: ["venue", "location"] },
      lecturer_staff_id: { parse: p.text, aliases: ["lecturer"] },
      session_type: { parse: p.text, aliases: ["type"] },
      status: { parse: sessionStatus },
      status_note: { parse: p.text, aliases: ["note", "notes"] },
    },
    toRecord: (r, refs) => {
      if ((r.start as string) >= (r.end as string)) throw new RefError("end", `Ends at ${r.end}, which is not after the start (${r.start})`);
      return {
        moduleId: ref(refs.modulesByCode, "module_code", "module")(r.module_code),
        groupId: ref(refs.groupsByExt, "group_id", "group")(r.group_id),
        lecturerStaffId: ref(refs.staffByExt, "lecturer_staff_id", "staff member")(r.lecturer_staff_id),
        day: r.day,
        startTime: `${r.start}:00`,
        endTime: `${r.end}:00`,
        room: r.room,
        sessionType: r.session_type,
        status: r.status ?? "scheduled",
        statusNote: r.status_note,
      };
    },
  },
  calendar: {
    label: "Academic calendar",
    table: s.calendarEvents,
    idColumn: "event_id",
    columns: {
      event_id: { required: true, parse: p.text },
      title: { required: true, parse: p.text, aliases: ["event"] },
      type: { required: true, parse: calKind },
      start_date: { required: true, parse: p.date, aliases: ["date", "from"] },
      end_date: { parse: p.date, aliases: ["to"] },
      academic_year: { required: true, parse: p.text },
      programme_id: { parse: p.text },
      module_code: { parse: p.text },
    },
    toRecord: (r, refs) => {
      if (r.end_date && (r.end_date as string) < (r.start_date as string)) throw new RefError("end_date", `End date ${r.end_date} is before the start date`);
      return {
        title: r.title,
        kind: r.type,
        startsOn: r.start_date,
        endsOn: r.end_date,
        academicYear: r.academic_year,
        programmeId: ref(refs.programmesByExt, "programme_id", "programme")(r.programme_id),
        moduleId: ref(refs.modulesByCode, "module_code", "module")(r.module_code),
      };
    },
  },
  batch_reps: {
    label: "Batch representatives",
    table: s.batchReps,
    idColumn: "rep_id",
    columns: {
      rep_id: { required: true, parse: p.text },
      batch_id: { required: true, parse: p.text },
      name: { required: true, parse: p.text },
      phone: { parse: p.text, aliases: ["contact_number"] },
      email: { parse: p.email, aliases: ["contact_email"] },
    },
    toRecord: (r, refs) => ({
      batchId: ref(refs.batchesByExt, "batch_id", "batch")(r.batch_id),
      name: r.name,
      phone: r.phone,
      email: r.email,
    }),
  },
  clubs: {
    label: "Clubs and societies",
    table: s.clubs,
    idColumn: "club_id",
    columns: {
      club_id: { required: true, parse: p.text },
      name: { required: true, parse: p.text, aliases: ["club", "club_name"] },
      overview: { parse: p.text, aliases: ["description"] },
      contact_email: { parse: p.email },
      member_count: { parse: p.int, aliases: ["members"] },
      signup_url: { parse: p.url, aliases: ["signup_link", "sign_up_link"] },
    },
    toRecord: (r) => ({
      name: r.name,
      overview: r.overview,
      committeeContacts: r.contact_email ? [{ name: "Committee", email: r.contact_email as string }] : null,
      memberCount: r.member_count,
      signupUrl: r.signup_url,
    }),
  },
  documents: {
    label: "Policies, handbooks and forms",
    table: s.documents,
    idColumn: "document_id",
    columns: {
      document_id: { required: true, parse: p.text },
      title: { required: true, parse: p.text },
      category: { required: true, parse: docCategory },
      kind: { required: true, parse: docKind, aliases: ["type"] },
      file_url: { required: true, parse: p.url, aliases: ["link", "file"] },
      version: { parse: p.text },
      department_code: { parse: p.text, aliases: ["department"] },
    },
    toRecord: (r, refs) => ({
      title: r.title,
      category: r.category,
      kind: r.kind,
      fileUrl: r.file_url,
      version: r.version,
      departmentId: ref(refs.departmentsByCode, "department_code", "department")(r.department_code),
    }),
  },
};

/** Order to run a full sync so references exist before they are used. */
export const SYNC_ORDER: Dataset[] = ["programmes", "batches", "groups", "staff", "modules", "timetable", "calendar", "batch_reps", "clubs", "documents"];
