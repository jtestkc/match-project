const { S3Client, HeadBucketCommand, DeleteObjectCommand, ListBucketsCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl: getPresignedUrl } = require('@aws-sdk/s3-request-presigner');
const multer = require('multer');
const multerS3 = require('multer-s3');
const { v4: uuidv4 } = require('uuid');

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'beat-match-uploads';
const REGION = process.env.AWS_REGION || 'eu-north-1';

let s3 = null;
let isS3Configured = false;

module.exports.upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 }
});

async function initS3() {
  try {
    s3 = new S3Client({ region: REGION });
    // Verify configuration
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET_NAME }));
    isS3Configured = true;
  } catch (e) {
    console.warn('S3 not available:', e.message);
    s3 = null;
    isS3Configured = false;
  }

  if (isS3Configured) {
    module.exports.upload = multer({
      storage: multerS3({
        s3: s3,
        bucket: BUCKET_NAME,
        metadata: (req, file, cb) => {
          cb(null, {
            fieldName: file.fieldname,
            originalName: file.originalname,
            uploadTime: new Date().toISOString()
          });
        },
        key: (req, file, cb) => {
          const fileExtension = file.originalname.split('.').pop();
          const uniqueFileName = `${uuidv4()}.${fileExtension}`;
          cb(null, `music/${uniqueFileName}`);
        },
        contentType: multerS3.AUTO_CONTENT_TYPE,
        serverSideEncryption: 'AES256'
      }),
      limits: {
        fileSize: 15 * 1024 * 1024,
        files: 1
      },
      fileFilter: (req, file, cb) => {
        const allowedMimeTypes = [
          'audio/mpeg',
          'audio/wav',
          'audio/ogg',
          'audio/mp4',
          'audio/x-m4a',
          'image/jpeg',
          'image/png',
          'image/webp'
        ];
        if (!allowedMimeTypes.includes(file.mimetype)) {
          return cb(new Error('Invalid file type: ' + file.mimetype + '. Allowed: audio/mpeg, audio/wav, audio/ogg, audio/mp4, image/jpeg, image/png'), false);
        }
        cb(null, true);
      }
    });
  }
}

const getSignedUrl = async (key) => {
  if (!s3) throw new Error('S3 not configured');

  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key
  });
  
  return getPresignedUrl(s3, command, { expiresIn: 3600 });
};

const deleteFile = async (key) => {
  if (!s3) return Promise.resolve();

  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key
  });

  return s3.send(command);
};

const listBuckets = async () => {
  if (!s3) return [];

  const command = new ListBucketsCommand({});
  const data = await s3.send(command);
  return data.Buckets || [];
};

module.exports.initS3 = initS3;
module.exports.getSignedUrl = getSignedUrl;
module.exports.deleteFile = deleteFile;
module.exports.listBuckets = listBuckets;
module.exports.BUCKET_NAME = BUCKET_NAME;
module.exports.isS3Configured = isS3Configured;
