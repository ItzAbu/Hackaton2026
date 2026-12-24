// The four job ads and the one that is open. Everything here is made up.

/** Where SkillEscape answers. It is also in northgate_jobs.hocon and agent-manifest.json: README.md says how to change all three. */
export const SKILLESCAPE = "http://127.0.0.1:3000";

export const JOBS = [
  {
    id: "junior-electrician",
    title: "Junior electrician",
    company: "Tansyfield Electrical",
    place: "Eastmere",
    hours: "Full time, Monday to Friday",
    about: "We fit and repair electrical systems in homes. You will work next to a senior electrician for the first six months.",
    duties: ["Wire sockets, switches and lights", "Find faults and explain them to the customer", "Work safely on the electrical panel"],
    needs: ["You can read a simple wiring diagram", "Driving licence"],
    test: "The skills test should take 30 minutes at most.",
  },
  {
    id: "maintenance-technician",
    title: "Maintenance technician",
    company: "Dunmarrow Building Care",
    place: "Port Ellery",
    hours: "Full time, one weekend a month on call",
    about: "We look after three office buildings. You are the first person people call when something stops working.",
    duties: ["Replace switches, sockets and lamps", "Find out why a circuit trips", "Fix doors, taps and small leaks", "Keep the repair log up to date"],
    needs: ["Basic electrical skills", "You plan your own day"],
    test: "The skills test should take 25 minutes at most.",
  },
  {
    id: "junior-developer",
    title: "Junior developer",
    company: "Quillbeck Software",
    place: "Eastmere or remote",
    hours: "Full time, flexible hours",
    about: "We write booking software for small museums. You will join a team of four and ship small changes every week.",
    duties: ["Fix bugs in a web app", "Read and test other people's code", "Write small features with a colleague"],
    needs: ["You know the basics of one programming language", "You ask when something is not clear"],
    test: "The skills test should take 30 minutes at most.",
  },
  {
    id: "barista",
    title: "Barista",
    company: "Pennywhistle Lane Coffee",
    place: "Port Ellery",
    hours: "Part time, 20 hours, mornings",
    about: "A small coffee bar by the station. Most people come in between seven and nine, so mornings are quick.",
    duties: ["Make coffee and tea", "Take orders and payments", "Keep the counter clean"],
    needs: ["You are friendly under pressure", "You can start at half past six"],
    test: "The skills test should take 20 minutes at most.",
  },
];

/** The open job is the one in the page address, so a link to a job and the Back button work. */
export function openJob(hash = globalThis.location?.hash ?? "") {
  return JOBS.find((job) => `#${job.id}` === hash) ?? JOBS[0];
}
