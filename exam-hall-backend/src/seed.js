import dns from "dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]); // fixes the Node-specific SRV DNS timeout -- this script
                                          // connects to MongoDB independently from server.js, so it
                                          // needs this same fix applied separately.

import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { haversineDistance } from "./utils/dijkstra.js"; // used to auto-calculate real edge weights below

import User from "./models/User.js";
import Hall from "./models/Hall.js";
import CampusNode from "./models/CampusNode.js";
import CampusEdge from "./models/CampusEdge.js";
import Timetable from "./models/Timetable.js";
import SeatAssignment from "./models/SeatAssignment.js";
import TimeSlot from "./models/TimeSlot.js"; // NEW
import Notification from "./models/Notification.js"; // NEW

/**
 * Run with: node src/seed.js
 * Wipes and recreates sample data for every collection -- real halls
 * (with capacities taken from the CEG convocation route map), real
 * campus GPS coordinates (Anna University, Guindy campus), and test
 * student/rep/staff accounts so the whole app has real, connected data
 * to run against instead of empty arrays.
 */
async function seed() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Hall.deleteMany({}),
    CampusNode.deleteMany({}),
    CampusEdge.deleteMany({}),
    Timetable.deleteMany({}),
    SeatAssignment.deleteMany({}),
    TimeSlot.deleteMany({}), // NEW
    Notification.deleteMany({}), // NEW
  ]);

  // -----------------------------------------------------------------
  // HALLS -- real venue names and capacities from the convocation map.
  // Only Vivekananda Auditorium currently has a matching real GPS
  // coordinate (see RAW_LOCATIONS below) -- the other four are real
  // venues but still need their coordinates collected from Google Maps
  // before they can be linked into the navigation graph.
  // -----------------------------------------------------------------
  const halls = await Hall.insertMany([
  { name: "TAG Auditorium", roomNo: "TAG-01", block: "CEG", floor: 0, capacity: 300, type: "Theory" },
  { name: "Henry Maudslay Hall", roomNo: "HM-01", block: "CEG", floor: 0, capacity: 175, type: "Theory" },
  { name: "Hall No 10", roomNo: "10", block: "CEG Main Building", floor: 0, capacity: 900, type: "Theory" },
  { name: "Hall No 13", roomNo: "13", block: "CEG Main Building", floor: 0, capacity: 800, type: "Theory" },
  { name: "Distance Education Auditorium", roomNo: "DEA-01", block: "CEG", floor: 0, capacity: 300, type: "Theory" },
  { name: "Vivekananda Auditorium", roomNo: "VA-01", block: "CEG", floor: 0, capacity: 800, type: "Theory" },
]);

  // -----------------------------------------------------------------
  // USERS -- passwords hashed through the same method register/login use,
  // so these accounts behave identically to ones created through the
  // real signup flow.
  // -----------------------------------------------------------------
  const studentPasswordHash = await User.hashPassword("Student@123");
  const repPasswordHash = await User.hashPassword("Rep@12345");
  const staffPasswordHash = await User.hashPassword("Staff@123");

  const student = await User.create({
    name: "Aditi Rao",
    rollNo: "21CS045",
    email: "aditi.rao@student.annauniv.edu",
    passwordHash: studentPasswordHash,
    role: "student",
    department: "CSE",
    category: "Regular",
    section: "B",
    semester: 5,
    isVerified: true,
  });

//   Student:
// Email: aditi.rao@student.annauniv.edu
// Password: Student@123
// Rep:
// Email: mukil.k@student.annauniv.edu
// Password: Rep@12345
//  uvanthika@annauniv.edu / Staff@123

  const rep = await User.create({
    name: "Mukil Karunanidhi",
    rollNo: "21CS050",
    email: "mukil.k@student.annauniv.edu",
    passwordHash: repPasswordHash,
    role: "rep",
    department: "CSE",
    category: "Regular",
    section: "B",
    semester: 5,
    isVerified: true,
  });

  const staff = await User.create({
    name: "Uvanthika",
    email: "uvanthika@annauniv.edu",
    passwordHash: staffPasswordHash,
    role: "staff",
    department: "CSE",
    qualification: "Dr.",
    designation: "Assistant Professor",
    yearsOfExperience: 8,
    isAdmin: true, // NEW -- this is the one account that can add/edit halls; staff2 below deliberately isn't admin, to test the restriction
    isVerified: true,
  });

  // NEW -- a SECOND staff account, purely so you can test the in-app
  // incharge request/accept flow: log in as `staff` in one browser (or
  // Incognito window), create an exam, assign incharge to `staff2`; then
  // log in as `staff2` in another window and Accept/Reject it from their
  // dashboard's "Incharge requests for you" inbox.
  // Also NOT an admin -- log in as this one to confirm "Add hall" is hidden
  // on Manage Halls, and that /api/staff/halls (POST/PUT) 403s directly.
  const staff2PasswordHash = await User.hashPassword("Staff@456");
  const staff2 = await User.create({
    name: "Karthik Raja",
    email: "karthik.raja@annauniv.edu",
    passwordHash: staff2PasswordHash,
    role: "staff",
    department: "CSE",
    qualification: "Mr.",
    designation: "Assistant Professor",
    yearsOfExperience: 4,
    isVerified: true,
  });

  // NEW -- default exam sessions, replacing the old hardcoded 24-hour
  // TIME_SLOTS array. Staff can add/remove more from Allocate Exams; these
  // three just give the dropdown something to show on a fresh seed.
  await TimeSlot.insertMany([
    { label: "Forenoon", startTime: "09:30", endTime: "12:30", createdBy: staff._id },
    { label: "Afternoon", startTime: "13:30", endTime: "16:30", createdBy: staff._id },
    { label: "Evening", startTime: "17:00", endTime: "19:00", createdBy: staff._id },
  ]);

  // -----------------------------------------------------------------
  // CAMPUS NAVIGATION GRAPH -- real coordinates, Anna University CEG campus.
  // -----------------------------------------------------------------
  const RAW_LOCATIONS = [
    { nodeId: "mainGate", label: "Main gate", lat: 13.010029800018092, lng: 80.24047084083097 },
    { nodeId: "library", label: "Central library entrance", lat: 13.010588212866192, lng: 80.23781299170423 },
    { nodeId: "computerCenter", label: "Ramanujan computer center", lat: 13.010761156623182, lng: 80.23715370404902 },
    { nodeId: "irs", label: "Institute of Remote Sensing", lat: 13.00931583723178, lng: 80.23638030891503 },
    { nodeId: "redBuilding", label: "Red building", lat: 13.01118116238797, lng: 80.23544209186724 },
    { nodeId: "techForum", label: "CEG Tech Forum", lat: 13.010798215983979, lng: 80.23654513082883 },
    // The only venue we have both a real coordinate AND a real hall
    // capacity for right now -- this is the one node that gets `hallName` set.
    { nodeId: "vivekAuditorium", label: "Vivekananda Auditorium", lat: 13.011811169701168, lng: 80.23634227308877, hallName: "Vivekananda Auditorium" },
    { nodeId: "alumni", label: "Alumni Association CEG", lat: 13.012836472298119, lng: 80.23648173778507 },
    { nodeId: "csDept", label: "Dept. of Computer Science", lat: 13.012922943407599, lng: 80.23577173569484 },
    { nodeId: "eceDept", label: "Dept. of Electronics & Comm.", lat: 13.012824119280026, lng: 80.23526459134469 },
    { nodeId: "coopStore", label: "Cooperative Store", lat: 13.011774110491778, lng: 80.2351251266484 },
    { nodeId: "ctdt", label: "Centre for Technology Development", lat: 13.013153122172172, lng: 80.23380698162092 },
    { nodeId: "cfr", label: "Centre for Research", lat: 13.010839011558087, lng: 80.23166739939273 },
    { nodeId: "coe", label: "Controller of Examinations", lat: 13.009856779352491, lng: 80.23168684163213 },
    { nodeId: "mullaiHostel", label: "Mullai girls hostel", lat: 13.013163835268397, lng: 80.23702369066338 },
    { nodeId: "thumbaiHostel", label: "Thumbai boys hostel", lat: 13.01386916032887, lng: 80.2388216167639 },
    { nodeId: "rojaHostel", label: "Roja hostel", lat: 13.01327946246501, lng: 80.23813923557063 },
    { nodeId: "acTechCanteen", label: "AC Tech college canteen", lat: 13.008852070314884, lng: 80.23811490412473 },
    { nodeId: "mainCanteen", label: "CEG main canteen", lat: 13.010502753025358, lng: 80.2367327429485 },
    { nodeId: "gurunathStore", label: "Gurunath Store", lat: 13.010494803315074, lng: 80.23656548005644 },
    { nodeId: "kotturpuramGate", label: "Kotturpuram gate", lat: 13.012231259308876, lng: 80.24029887206802 },
    { nodeId: "sportsGround", label: "CEG sports ground", lat: 13.011718402271663, lng: 80.23748295373795 },
  ];

  // Project real lat/lng onto a flat x/y grid for Sigma.js to draw --
  // lng becomes x, lat becomes y (inverted so north is "up" on screen),
  // scaled up into reasonable pixel-sized numbers.
  const lats = RAW_LOCATIONS.map((n) => n.lat);
  const lngs = RAW_LOCATIONS.map((n) => n.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const SCALE = 40000; // tune this if nodes look too spread out or too cramped on screen

  const nodeDocs = RAW_LOCATIONS.map((loc) => ({
    nodeId: loc.nodeId,
    label: loc.label,
    lat: loc.lat,
    lng: loc.lng,
    x: (loc.lng - minLng) * SCALE,
    y: (maxLat - loc.lat) * SCALE,
    hall: loc.hallName ? halls.find((h) => h.name === loc.hallName)?._id : undefined,
  }));

  const nodes = await CampusNode.insertMany(nodeDocs);

  // Which pairs of locations are walkable directly, based on the general
  // layout from the route map (not just raw distance -- two buildings
  // can be geographically close but not directly walkable between).
  const EDGE_PAIRS = [
    ["mainGate", "techForum"],
    ["techForum", "library"],
    ["techForum", "gurunathStore"],
    ["gurunathStore", "mainCanteen"],
    ["library", "computerCenter"],
    ["computerCenter", "irs"],
    ["computerCenter", "redBuilding"],
    ["redBuilding", "vivekAuditorium"],
    ["vivekAuditorium", "alumni"],
    ["vivekAuditorium", "sportsGround"],
    ["alumni", "csDept"],
    ["csDept", "eceDept"],
    ["eceDept", "coopStore"],
    ["coopStore", "cfr"],
    ["cfr", "coe"],
    ["alumni", "ctdt"],
    ["mainGate", "mullaiHostel"],
    ["mullaiHostel", "rojaHostel"],
    ["rojaHostel", "thumbaiHostel"],
    ["sportsGround", "kotturpuramGate"],
    ["sportsGround", "acTechCanteen"],
  ];

  function findNode(nodeId) {
    return nodeDocs.find((n) => n.nodeId === nodeId);
  }

  // Edge weight = real walking distance in meters, calculated automatically
  // from the real GPS coordinates -- no manual guessing needed.
  const edgeDocs = EDGE_PAIRS.map(([fromId, toId]) => {
    const from = findNode(fromId);
    const to = findNode(toId);
    const weight = Math.round(haversineDistance(from.lat, from.lng, to.lat, to.lng));
    return { from: fromId, to: toId, weight };
  });

  await CampusEdge.insertMany(edgeDocs);

  // -----------------------------------------------------------------
  // A real, published exam for the student/rep's own department+section+category,
  // held at Vivekananda Auditorium (the one venue with a real coordinate).
  // -----------------------------------------------------------------
  const exam = await Timetable.create({
    subject: "Database Management Systems",
    examType: "CA",
    department: "CSE",
    section: "B",
    category: "Regular",
    date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
    timeSlot: "10:00-12:00",
    hall: halls.find((h) => h.name === "Vivekananda Auditorium")._id,
    inCharge: staff._id,
    // NEW -- kept consistent with the new incharge/hall workflow fields:
    // this seeded entry is already fully confirmed on both sides, matching
    // its status: "Published" below (Timetable.status only flips to
    // "Published" once inChargeStatus is "Accepted" AND hallStatus is
    // "Confirmed" -- see staffController.publishIfReady).
    inChargeStatus: "Accepted",
    hallStatus: "Confirmed",
    registeredStrength: 65,
    status: "Published",
    createdBy: staff._id, // NEW
  });

  // A seat for that exam, so the Seat Finder page has something to return.
  await SeatAssignment.create({
    timetable: exam._id,
    regNo: student.rollNo.toUpperCase(), // normalized the same way getSeat() looks it up
    hall: halls.find((h) => h.name === "Vivekananda Auditorium")._id,
    row: "3",
    seat: "14",
  });

  console.log("Seed complete:");
  console.log("- Student login: aditi.rao@student.annauniv.edu / Student@123");
  console.log("- Rep login:     mukil.k@student.annauniv.edu / Rep@12345");
  console.log("- Staff login:   uvanthika@annauniv.edu / Staff@123  (admin -- can manage halls)");
  console.log("- Staff login 2: karthik.raja@annauniv.edu / Staff@456  (NOT admin -- use to test incharge accept/reject and that hall management is blocked)");
  console.log(`- ${halls.length} halls, ${nodes.length} real campus nodes, ${edgeDocs.length} edges`);
  console.log("- 3 default exam time sessions (Forenoon/Afternoon/Evening) -- edit from Allocate Exams");
  console.log("- 1 published exam at Vivekananda Auditorium, 1 seat assignment");
  console.log("");
  console.log("NOTE: Hall No 10, Hall No 13, TAG Auditorium, Henry Maudslay Hall, and");
  console.log("Distance Education Auditorium are real halls but still need real GPS");
  console.log("coordinates added to RAW_LOCATIONS before they'll appear in navigation.");

  await mongoose.connection.close();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});