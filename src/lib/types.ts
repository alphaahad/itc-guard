export interface Doc {
  id: string;
  vendorName: string;
  gstin: string;
  invoiceNo: string;
  date: string; // yyyy-mm-dd
  taxable: number;
  igst: number;
  cgst: number;
  sgst: number;
  /** Register only: is this a common input service used by all branches (for ISD)? */
  common?: boolean;
  /** 2B only: ITC availability flag from GSTR-2B ("Y"/"N") and reason. */
  itcAvailable?: boolean;
  itcReason?: string;
  /** 2B only: vendor's GSTR-1 filing date. */
  filedOn?: string;
}

export type Bucket =
  | 'matched'
  | 'probable'
  | 'value_mismatch'
  | 'tax_head_mismatch'
  | 'date_mismatch'
  | 'itc_blocked'
  | 'missing_in_2b'
  | 'only_in_2b';

export interface ResultRow {
  id: string;
  bucket: Bucket;
  book?: Doc;
  portal?: Doc;
  /** ITC claimed from books that the 2B does not support (₹). */
  itcAtRisk: number;
  /** Plain facts the rules engine found; the AI only rephrases these. */
  facts: string[];
  /** Matched after normalising the invoice number format. */
  normalisedMatch?: boolean;
}

export const BUCKET_LABEL: Record<Bucket, string> = {
  matched: 'Matched',
  probable: 'Probable match (review)',
  value_mismatch: 'Value mismatch',
  tax_head_mismatch: 'Tax head mismatch',
  date_mismatch: 'Date mismatch',
  itc_blocked: 'ITC not available in 2B',
  missing_in_2b: 'Missing in GSTR-2B',
  only_in_2b: 'In 2B, not in books',
};

export const tax = (d: Pick<Doc, 'igst' | 'cgst' | 'sgst'>) => d.igst + d.cgst + d.sgst;
