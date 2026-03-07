export interface UploadObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface UploadedObject {
  key: string;
  url: string;
  contentType: string;
  size: number;
}

export interface StorageAdapter {
  upload(input: UploadObjectInput): Promise<UploadedObject>;
  getUrl(key: string): string;
  delete(key: string): Promise<void>;
}
