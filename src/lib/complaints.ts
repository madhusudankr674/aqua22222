import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  type ComplaintStatus,
  type IssueCategory,
  type ReportFormInput,
  type Ward,
  extractMobileLast4,
  generateComplaintId,
} from './constants';
import { OperationType, db, handleFirestoreError } from './firebase';
import type { StorageProvider, UploadedPhotoResult } from './imageUpload';

export interface ComplaintRecord {
  complaintId: string;
  citizenUid: string;
  citizenName: string;
  mobile: string;
  mobileLast4: string;
  ward: Ward;
  locality: string;
  category: IssueCategory;
  description: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  observationDate: string;
  continuingIssue: boolean;
  status: ComplaintStatus;
  imageUrls: string[];
  imageProviders: StorageProvider[];
  engineerRemarks?: string;
  correctiveAction?: string;
  assignedEngineer?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ComplaintPublicRecord {
  complaintId: string;
  citizenUid: string;
  mobileLast4: string;
  ward: Ward;
  locality: string;
  category: IssueCategory;
  status: ComplaintStatus;
  landmark?: string;
  imageUrls: string[];
  engineerRemarks?: string;
  correctiveAction?: string;
  assignedEngineer?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TimelineEntry {
  id: string;
  complaintId: string;
  status: ComplaintStatus;
  note: string;
  actorUid: string;
  actorRole: 'citizen' | 'engineer';
  createdAt?: Timestamp;
}

export async function createComplaintAtomically(params: {
  complaintId: string;
  citizenUid: string;
  input: ReportFormInput;
  uploads: UploadedPhotoResult[];
}): Promise<ComplaintRecord> {
  const { complaintId, citizenUid, input, uploads } = params;
  const mobile = input.mobile.trim();
  const mobileLast4 = extractMobileLast4(mobile);
  const imageUrls = uploads.map((u) => u.url);
  const imageProviders = uploads.map((u) => u.provider);
  const eventId = `evt_${Date.now()}`;

  const complaintRef = doc(db, 'complaints', complaintId);
  const publicRef = doc(db, 'complaintPublic', complaintId);
  const timelineRef = doc(db, 'complaints', complaintId, 'timeline', eventId);

  const complaintPayload = {
    complaintId,
    citizenUid,
    citizenName: input.citizenName.trim().slice(0, 100),
    mobile,
    mobileLast4,
    ward: input.ward,
    locality: input.locality.trim().slice(0, 120),
    category: input.category,
    description: input.description.trim().slice(0, 1500),
    landmark: input.landmark.trim().slice(0, 200),
    latitude: input.latitude,
    longitude: input.longitude,
    observationDate: input.observationDate.trim().slice(0, 40),
    continuingIssue: Boolean(input.continuingIssue),
    status: 'Submitted' as ComplaintStatus,
    imageUrls,
    imageProviders,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const publicPayload = {
    complaintId,
    citizenUid,
    mobileLast4,
    ward: input.ward,
    locality: input.locality.trim().slice(0, 120),
    category: input.category,
    status: 'Submitted' as ComplaintStatus,
    landmark: input.landmark.trim().slice(0, 200),
    imageUrls,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const timelinePayload = {
    complaintId,
    status: 'Submitted' as ComplaintStatus,
    note:
      imageUrls.length > 0
        ? `Report registered with ${imageUrls.length} supporting photograph(s).`
        : 'Report registered by citizen.',
    actorUid: citizenUid,
    actorRole: 'citizen' as const,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(publicRef, publicPayload);
    batch.set(complaintRef, complaintPayload);
    batch.set(timelineRef, timelinePayload);
    for (const upload of uploads) {
      if (upload.pendingFirestorePhoto) {
        const p = upload.pendingFirestorePhoto;
        batch.set(doc(db, 'complaints', complaintId, 'photos', p.photoId), {
          photoId: p.photoId,
          complaintId: p.complaintId,
          citizenUid,
          contentType: p.contentType,
          dataUrl: p.dataUrl,
          sizeBytes: p.sizeBytes,
          width: p.width,
          height: p.height,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `complaints/${complaintId}`);
  }

  return {
    ...complaintPayload,
    createdAt: undefined,
    updatedAt: undefined,
  };
}

export async function lookupPublicComplaint(
  complaintId: string,
  mobileLast4: string
): Promise<ComplaintPublicRecord | null> {
  const cleanId = complaintId.trim();
  const cleanLast4 = mobileLast4.replace(/\D/g, '').slice(-4);
  if (!cleanId || cleanLast4.length !== 4) return null;

  try {
    const snap = await getDoc(doc(db, 'complaintPublic', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data() as ComplaintPublicRecord;
    if (data.mobileLast4 !== cleanLast4) return null;
    return data;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `complaintPublic/${cleanId}`);
  }
}

export async function listCitizenComplaints(uid: string): Promise<ComplaintRecord[]> {
  try {
    const q = query(
      collection(db, 'complaints'),
      where('citizenUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ComplaintRecord);
  } catch (err) {
    // Fallback without orderBy in case composite index hasn't finished building yet
    try {
      const qFallback = query(
        collection(db, 'complaints'),
        where('citizenUid', '==', uid),
        limit(30)
      );
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => d.data() as ComplaintRecord);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'complaints');
    }
  }
}

export async function listAllComplaintsForEngineer(): Promise<ComplaintRecord[]> {
  try {
    const q = query(collection(db, 'complaints'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ComplaintRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'complaints');
  }
}

export async function listComplaintTimeline(complaintId: string): Promise<TimelineEntry[]> {
  try {
    const q = query(
      collection(db, 'complaints', complaintId, 'timeline'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimelineEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `complaints/${complaintId}/timeline`);
  }
}

export async function updateComplaintStatusAsEngineer(params: {
  complaintId: string;
  actorUid: string;
  status: ComplaintStatus;
  engineerRemarks: string;
  correctiveAction: string;
  assignedEngineer: string;
}): Promise<void> {
  const { complaintId, actorUid, status, engineerRemarks, correctiveAction, assignedEngineer } = params;
  const eventId = `evt_${Date.now()}`;
  const updates = {
    status,
    engineerRemarks: engineerRemarks.trim().slice(0, 1000),
    correctiveAction: correctiveAction.trim().slice(0, 1000),
    assignedEngineer: assignedEngineer.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'complaints', complaintId), updates);
    batch.update(doc(db, 'complaintPublic', complaintId), updates);
    batch.set(doc(db, 'complaints', complaintId, 'timeline', eventId), {
      complaintId,
      status,
      note: engineerRemarks.trim().slice(0, 500) || `Status updated to ${status}.`,
      actorUid,
      actorRole: 'engineer',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `complaints/${complaintId}`);
  }
}

export { generateComplaintId };
