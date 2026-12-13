import type { AdminDriver, AdminDriverDetail, AdminDriversPage, DriverStatus } from "@masafa/api";

const docs = (status: "PENDING" | "APPROVED"): AdminDriver["documents"] =>
  (["NATIONAL_ID_FRONT", "NATIONAL_ID_BACK", "DRIVING_LICENSE", "VEHICLE_LICENSE", "CRIMINAL_RECORD", "PERSONAL_PHOTO"] as const).map((type, i) => ({
    id: `doc-${type}-${i}`,
    type,
    status,
    reviewNote: null,
  }));

const PERSONAL = ["NATIONAL_ID_FRONT", "NATIONAL_ID_BACK", "DRIVING_LICENSE", "CRIMINAL_RECORD", "PERSONAL_PHOTO"] as const;
/** معتمد على الدليفري وأضاف عربية لتطبيق السائق: رخصة مركبتها مستنية المراجعة. */
const both: AdminDriver = {
  id: "00000000-0000-4000-8000-0000000000d4",
  fullName: "كريم سامي",
  phone: "+201044445555",
  status: "APPROVED",
  serviceTypes: ["ORDERS", "PARCELS", "RIDES"],
  rating: 4.6,
  rejectionReason: null,
  vehicle: { type: "MOTORCYCLE", make: "Honda", model: "Wave", plateNumber: "م ن ع ٧٨٩" },
  documents: [
    ...PERSONAL.map((type) => ({ id: `d4-${type}`, type, status: "APPROVED" as const, reviewNote: null, app: null })),
    { id: "d4-VL-D", type: "VEHICLE_LICENSE", status: "APPROVED", reviewNote: null, app: "DELIVERY" },
    { id: "d4-VL-R", type: "VEHICLE_LICENSE", status: "PENDING", reviewNote: null, app: "RIDE" },
  ],
  missingDocuments: [],
  hasPendingDocuments: true,
  apps: {
    DELIVERY: { vehicle: { type: "MOTORCYCLE", make: "Honda", model: "Wave", plateNumber: "م ن ع ٧٨٩" }, ready: true, missingDocuments: [], services: ["ORDERS", "PARCELS"] },
    RIDE: { vehicle: { type: "ECONOMY_CAR", make: "Kia", model: "Cerato", plateNumber: "ط ر ق ٢٤٦" }, ready: false, missingDocuments: [], services: ["RIDES"] },
  },
};

let drivers: AdminDriver[] = [
  { id: "00000000-0000-4000-8000-0000000000d1", fullName: "محمد علي", phone: "+201011112222", status: "UNDER_REVIEW", serviceTypes: ["ORDERS", "PARCELS"], rating: 0, rejectionReason: null, vehicle: { type: "MOTORCYCLE", make: "Bajaj", model: "Boxer", plateNumber: "ط ب ع ١٢٣" }, documents: docs("PENDING"), missingDocuments: [] },
  { id: "00000000-0000-4000-8000-0000000000d2", fullName: "أحمد حسن", phone: "+201022223333", status: "APPROVED", serviceTypes: ["RIDES"], rating: 4.8, rejectionReason: null, vehicle: { type: "ECONOMY_CAR", make: "Hyundai", model: "Elantra", plateNumber: "س ق ر ٤٥٦" }, documents: docs("APPROVED"), missingDocuments: [] },
  { id: "00000000-0000-4000-8000-0000000000d3", fullName: null, phone: "+201033334444", status: "PENDING_DOCUMENTS", serviceTypes: [], rating: 0, rejectionReason: null, vehicle: null, documents: [], missingDocuments: ["NATIONAL_ID_FRONT", "DRIVING_LICENSE"] },
  both,
];

/** يحاكي GET /v1/admin/drivers و POST /v1/admin/drivers/{id}/review (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const driverMocks = {
  async list(status?: DriverStatus): Promise<AdminDriversPage> {
    await new Promise((r) => setTimeout(r, 120));
    return { items: status ? drivers.filter((d) => d.status === status) : drivers, nextCursor: null };
  },
  async get(id: string): Promise<AdminDriverDetail> {
    await new Promise((r) => setTimeout(r, 120));
    const d = drivers.find((x) => x.id === id)!;
    const old = d.documents.slice(0, 1).map((doc) => ({ ...doc, id: `${doc.id}-old`, status: "REJECTED" as const, reviewNote: "الصورة غير واضحة", createdAt: "2026-12-01T10:00:00Z" }));
    return { ...d, documentHistory: [...d.documents.map((doc) => ({ ...doc, createdAt: "2026-12-07T10:00:00Z" })), ...old], urlExpiresInS: 300 };
  },
  async review(id: string, decision: "APPROVE" | "REJECT" | "SUSPEND", documentDecisions: { documentId: string; status: "APPROVED" | "REJECTED" }[]) {
    await new Promise((r) => setTimeout(r, 120));
    const status: DriverStatus = decision === "APPROVE" ? "APPROVED" : decision === "REJECT" ? "REJECTED" : "SUSPENDED";
    drivers = drivers.map((d) =>
      d.id !== id
        ? d
        : {
            ...d,
            status,
            hasPendingDocuments: false,
            documents: d.documents.map((doc) => {
              const dd = documentDecisions.find((x) => x.documentId === doc.id);
              return dd ? { ...doc, status: dd.status } : decision === "APPROVE" ? { ...doc, status: "APPROVED" } : doc;
            }),
          },
    );
  },
};
