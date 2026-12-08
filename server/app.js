import Fastify from 'fastify';
import {loadRadio,registerRadio} from './radio.js';
import {registerRadioStations} from './radio-stations.js';
import {loadRadioFm,fmCapabilities} from './radio-fm.js';
import {loadDynamicRenderer} from './radio-dynamic-render.js';
import {registerAi} from './ai.js';
import {createErrorDiagnostic} from './error-diagnostics.js';
import {prepareRecovery,registerRecovery} from './recovery.js';
import {registerLibraryCatalog} from './library-catalog.js';
import {registerPlaylists} from './playlists.js';
import {registerCustomThumbnails} from './custom-thumbnails.js';
import {registerImageDisplays,pageDisplayInfo} from './page-display.js';
import {registerUploadPreview} from './upload-preview.js';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, unlink, access, stat } from 'node:fs/promises';
import {storagePaths,initializeStorage} from './storage.js';
import {moveStorage} from './storage-move.js';
import { createReadStream, createWriteStream } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_ROOT } from './runtime.js';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { openDatabase, transaction } from './database.js';
import { hashPassword, verifyPassword, hashToken, newToken, httpError, parseRange, matchesFileType } from './security.js';
import { IMAGE_BOOK_MIME, IMAGE_TYPES, MAX_BOOK_PAGES, MAX_IMAGE_BYTES, imageExtension, createMediaProcessor, createThumbnailStore, removeItemDirectory } from './media.js';
import { registerResumableUploads } from './resumable.js';
import { registerVideoPreviews } from './video-previews.js';
import { registerVideoNavigation } from './video-navigation.js';
import { registerAnalytics } from './analytics.js';
import { registerProgress, publicProgress } from './progress.js';
import { registerPlaybackHandoff } from './playback-handoff.js';
import { registerDownloads } from './downloads.js';
import { registerSeries, shelfSeries, shelfSeriesMembership } from './series.js';
import { registerAccounts } from './accounts.js';
import { EPUB_MIME, EPUB_BUNDLE_MIME, MAX_EPUB_BYTES } from './ebook-types.js';
import packageInfo from '../package.json' with {type:'json'};
import { VIDEO_TYPES } from './video-types.js';
import { createVideoTranscoder } from './video-transcode.js';
import { registerVideoStreams, videoMetadata } from './video-stream.js';
import { AUDIO_TYPES, isAudio, isTimedMime } from './audio-types.js';
import { createAudioTranscoder } from './audio-transcode.js';
import { registerAppUpdates } from './app-updates.js';
import {createAdminAccess} from './admin-access.js';
import {registerAdmin} from './admin.js';
import {registerAdminJobs} from './admin-jobs.js';
import {createPublicItemSerializer} from './public-items.js';
import {playbackSource} from './playback-source.js';
import {createMaintenanceGate} from './maintenance-gate.js';
import {registerAdminBackups} from './admin-backups.js';
import {registerServerUpdates} from './server-updates.js';
import {registerAdminCleanup} from './admin-cleanup.js';
import {createMediaReset,registerAdminReset} from './admin-reset.js';
import {pendingShelfUploads} from './pending-uploads.js';
import {registerShelfManagement} from './shelf-management.js';
import {registerRememberSessions,issueRememberCookie,clearRememberCookie} from './remember-session.js';

import {thumbnailWebp} from './thumbnail-webp.js';
import {createJobLanes} from './job-pool.js';
import {createMediaPipeline} from './media-pipeline.js';
import {registerPrivateShelves} from './private-shelves.js';
import {createProcessingSettings,registerProcessingSettings} from './processing-settings.js';
import {registerHistoryRemoval} from './history.js';
import {assertAssetChanges,registerNameIntegrity} from './name-integrity.js';
import {initializeDefaultAdmin,defaultCredentialWarning} from './bootstrap-admin.js';
import {registerDiagnosticReports} from './diagnostic-reports.js';
import {createOperationalSettings,registerOperationalSettings} from './operational-settings.js';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const TICKET_MS = 60 * 60 * 1000;
const text = (maxLength, minLength = 1) => ({ type: 'string', minLength, maxLength });
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const email = { type: 'string', minLength: 3, maxLength: 254, pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };
const password = text(128, 12);
const credentials = object({ email, password:text(128,1),remember:{type:'boolean',default:true} },['email','password']);
const memberRole = { type: 'string', enum: ['editor', 'viewer'] };
const publicUser = u => ({ id: u.id, email: u.email, name: u.name });
const basePublicItem = i => ({
  id: i.id, shelfId: i.shelf_id, title: i.title, filename: i.filename, mimeType: i.mime_type,
  kind: i.mime_type === IMAGE_BOOK_MIME ? 'image-book' : i.mime_type === EPUB_MIME ? 'epub' : i.mime_type === 'application/pdf' ? 'pdf' : isAudio(i.mime_type) ? 'audio' : 'video',
  pageCount: i.page_count, thumbnailUrl: `/api/v1/items/${i.id}/thumbnail`, size: i.size, createdAt: i.created_at
});

export async function createApp(options = {}) {
  const dataDir = resolve(options.dataDir ?? process.env.DATA_DIR ?? './data');
  const selectedMedia=options.mediaDir??process.env.MEDIA_DIR;
  const storage=storagePaths(dataDir,selectedMedia===undefined?undefined:resolve(PROJECT_ROOT,selectedMedia));
  await initializeStorage(storage);
  const {mediaDir,uploadDir,stagingDir,booksDir,thumbnailDir,videoDir,originalDir,previewDir}=storage;
  const preparedRecovery=await prepareRecovery({storage,version:packageInfo.version,options});
  const db = openDatabase(join(dataDir, 'mirea.sqlite'));
  // The global switch controls both the pilot and stations before any radio setup.
  const radioFeatureEnabled = options.radioEnabled ?? (process.env.MIREA_RADIO_ENABLED === '1');
  let radio;
  try { if (radioFeatureEnabled) radio = await loadRadio(options.radioDir ?? process.env.MIREA_RADIO_DIR, options.radioNow, {db, uploadDir}); }
  catch (error) { db.close(); throw error; }
  if(options.bootstrapAdmin)await initializeDefaultAdmin(db);
  const operationalSettings=createOperationalSettings(db);
  const processingSettings=createProcessingSettings(db),jobPool=createJobLanes(()=>processingSettings.value);
  const reset=createMediaReset({db,storage});
  try{await reset.recover();}catch(error){db.close();throw error;}
  const media = options.mediaProcessor ?? createMediaProcessor({thumbnailLimit:()=>processingSettings.value.maxConcurrentThumbnails,previewLimit:()=>processingSettings.value.maxConcurrentPreviews});
  const videoTranscoder=options.videoTranscoder??createVideoTranscoder({active:()=>jobPool.lane('transcode').running});
  const audioTranscoder=options.audioTranscoder??createAudioTranscoder();
  const legacyThumbnail = createThumbnailStore(db, media, uploadDir, thumbnailDir);
  let mediaPipeline;
  const ensureThumbnail=async item=>{if(!mediaPipeline?.has(item.id))return legacyThumbnail(item);const path=await mediaPipeline.ensureThumbnail(item);try{await access(path);return path;}catch(error){if(error.code!=='ENOENT')throw error;if(db.prepare('SELECT canonical_ready FROM media_ingest WHERE asset_id=?').get(item.id)?.canonical_ready)return legacyThumbnail(item);throw httpError(503,'サムネイルを準備しています。');}};
  ensureThumbnail.inspect=()=>legacyThumbnail.inspect();
  const publicItem=createPublicItemSerializer(db,basePublicItem);
  const maxUploadBytes = Number(options.maxUploadBytes ?? operationalSettings.value.maxUploadBytes);
  if (!Number.isSafeInteger(maxUploadBytes) || maxUploadBytes <= 0) throw new Error('Invalid MAX_UPLOAD_BYTES');
  const chunkSize = Number(options.chunkSize ?? operationalSettings.value.uploadChunkBytes);
  if (!Number.isSafeInteger(chunkSize) || chunkSize < (options.chunkSize ? 1 : 64 * 1024) || chunkSize > 16 * 1024 * 1024) throw new Error('Invalid UPLOAD_CHUNK_BYTES (64 KiB–16 MiB)');
  const allowedOrigins = options.corsOrigins ?? (process.env.CORS_ORIGINS ?? 'https://localhost').split(',').map(x => x.trim()).filter(Boolean);
  const allowRegistration = options.allowRegistration ?? operationalSettings.value.allowRegistration;
  const app = Fastify({ logger: options.logger ? {
    serializers: { req: req => ({ method: req.method, url: req.url.split('?')[0], remoteAddress: req.ip }) }
  } : false, ...(options.https?{https:options.https}:{}), bodyLimit: 16384, requestTimeout: 30 * 60 * 1000, trustProxy: false });
  const maintenance=createMaintenanceGate(app);
  await app.register(cors, {
    origin: (origin, cb) => cb(null, Boolean(origin && allowedOrigins.includes(origin))),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Range', 'X-Chunk-SHA256','X-Mirea-Shelf-Unlock','If-None-Match'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'X-Next-Cursor','X-Chunk-SHA256','Retry-After','ETag','X-Mirea-Server-Time'],
    maxAge: 600
  });
  await app.register(rateLimit, { global: false, max: 10, timeWindow: '1 minute' });
  await app.register(multipart, { limits: { files: MAX_BOOK_PAGES, fields: 2, parts: MAX_BOOK_PAGES + 2, fileSize: maxUploadBytes, fieldSize: 800 } });
  const dummyHash = await hashPassword(newToken());
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  db.prepare('DELETE FROM playback_tickets WHERE expires_at <= ?').run(Date.now());
  const sweep = setInterval(() => {
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('DELETE FROM playback_tickets WHERE expires_at <= ?').run(Date.now());
    db.prepare('DELETE FROM shelf_unlocks WHERE expires_at<=?').run(Date.now());
    db.prepare('DELETE FROM shelf_challenges WHERE expires_at<=?').run(Date.now());
  }, 30 * 60 * 1000);
  sweep.unref();
  app.addHook('onClose', async () => { clearInterval(sweep); db.close(); });
  app.addHook('onSend', async (req, reply, payload) => {
    if(req.url.split('?')[0]==='/download-sw.js')reply.header('Service-Worker-Allowed','/').header('Cache-Control','no-store');
    if(req.url.split('?')[0]==='/manifest.webmanifest')reply.header('Content-Type','application/manifest+json; charset=utf-8').header('Cache-Control','no-cache');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', req.url.startsWith('/api/v1/app-updates/') ? 'no-store, no-transform' : req.url.split('?')[0].endsWith('/content') || req.url.includes('/hls/') ? 'private, no-store, no-transform' : 'no-store');
    return payload;
  });
  app.setErrorHandler((err, req, reply) => {
    const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 500 ? err.statusCode : 500;
    const diagnostic=createErrorDiagnostic(err,req,{status,serverVersion:packageInfo.version});
    if (status === 500) req.log.error({ err,errorId:diagnostic.errorId }, 'Request failed');
    const message = err.validation ? '入力内容を確認してください。' : status === 500 ? 'サーバーでエラーが発生しました。' : err.message;
    reply.header('X-Mirea-Error-ID',diagnostic.errorId).code(status).send({ error: message,...(status===423&&err.shelfUnlockRequired?{shelfUnlockRequired:err.shelfUnlockRequired}:{}),...(req.user?{diagnostic}:{}) });
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: '見つかりません。' }));

  function authenticate(req) {
    const token = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const session = token && db.prepare(`SELECT s.*, u.email, u.name FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE token_hash=? AND expires_at>?`).get(hashToken(token), Date.now());
    if (!session) throw httpError(401, 'ログインしてください。');
    if(!adminAccess.enabled(session.user_id))throw httpError(401,'アカウントは停止中です。');
    req.session = session;
    req.user = { id: session.user_id, email: session.email, name: session.name,...(defaultCredentialWarning(db,session.user_id)?{defaultCredentialWarning:true}:{}) };
  }
  function membership(shelfId, userId, roles) {
    const member = db.prepare('SELECT role FROM memberships WHERE shelf_id=? AND user_id=?').get(shelfId, userId);
    if (!member) throw httpError(404, '本棚が見つかりません。');
    if (roles && !roles.includes(member.role)) throw httpError(403, 'この操作を行う権限がありません。');
    return member.role;
  }
  function findItem(id, userId, roles) {
    if(!adminAccess.enabled(userId))throw httpError(401,'アカウントは停止中です。');
    const item = db.prepare('SELECT * FROM items WHERE id=?').get(id);
    if (!item) throw httpError(404, 'コンテンツが見つかりません。');
    membership(item.shelf_id, userId, roles);
    return item;
  }
  function loginResult(user,reply,remember=true) {
    const token = newToken();
    const expiresAt = Date.now() + SESSION_MS;
    db.prepare('INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)').run(randomUUID(), hashToken(token), user.id, expiresAt);
    if(reply){if(remember)issueRememberCookie(reply,token,expiresAt);else clearRememberCookie(reply);}
    return { user: {...publicUser(user),...(defaultCredentialWarning(db,user.id)?{defaultCredentialWarning:true}:{})}, token, expiresAt };
  }
  const auth = { preHandler: async req => authenticate(req) };
  const adminAccess=createAdminAccess(db,options,authenticate);
  if (radioFeatureEnabled) registerRadio(app,{radio,authenticate});
  const radioStations=radioFeatureEnabled&&(options.radioStations??((process.env.MIREA_RADIO_STATIONS??'1')==='1'));
  const fmDirectory=options.radioFmDir??process.env.MIREA_RADIO_FM_DIR;
  const radioFm=radioStations&&Boolean(fmDirectory);
  const fmClips=radioFm?await loadRadioFm(fmDirectory):new Map();
  const dynamicSettings=options.radioDynamicConfig??process.env.MIREA_RADIO_DYNAMIC_CONFIG;
  const dynamicRequested=radioFm&&Boolean(dynamicSettings||options.radioDynamicRenderer);
  let dynamicRenderer=options.radioDynamicRenderer;
  if(dynamicRequested&&!dynamicRenderer)try{dynamicRenderer=await loadDynamicRenderer(dynamicSettings,fmClips);}
  catch{app.log.warn('Local radio renderer unavailable; static audio fallback');}
  const dynamicEnabled=dynamicRequested&&typeof dynamicRenderer==='function';
  if(radioStations)await registerRadioStations(app,{db,authenticate,enabledUser:adminAccess.enabled,uploadDir,originalDir,
    now:options.radioNow,rateLimit:options.rateLimit,fmClips,radioFm,dynamicEnabled,dynamicRenderer,dynamicPoll:options.radioDynamicPoll,inTrackApprovals:options.radioInTrackApprovals??process.env.MIREA_RADIO_INTRACK_APPROVALS,headlineFile:options.radioHeadlinesFile??process.env.MIREA_RADIO_HEADLINES_FILE});
  registerDiagnosticReports(app,{db,authenticate,adminAccess,rateLimit:options.rateLimit});
  registerOperationalSettings(app,{settings:operationalSettings,processingSettings,adminAccess});
  const {requireUnlock:requireShelfUnlock}=registerPrivateShelves(app,{db,authenticate,membership,rateLimit:options.rateLimit});
  registerProcessingSettings(app,{processingSettings,jobPool,adminAccess});
  registerHistoryRemoval(app,{db,authenticate,findItem});
  registerRememberSessions(app,{db,authenticate,enabled:adminAccess.enabled,rateLimit:options.rateLimit});
  const authLimits = { config: { rateLimit: options.rateLimit === false ? false : { max: 10, timeWindow: '1 minute' } } };
  app.get('/api/health', async () => ({ status: 'ok',version:packageInfo.version,maintenanceLocked:maintenance.locked }));
  const updatesPath = options.appUpdatesDir ?? process.env.APP_UPDATES_DIR;
  registerAppUpdates(app, { directory: updatesPath ? resolve(PROJECT_ROOT, updatesPath) : undefined,releaseVersion:options.remoteUpdates?packageInfo.version:undefined });
  let analytics;
  function radioEnabledFor(req) {
    if (!radio?.available) return Boolean(radio);
    if (!req.headers.authorization) return false;
    try { authenticate(req); }
    catch (error) { if (error.statusCode === 401) return false; throw error; }
    return radio.available(req.user);
  }
  app.get('/api/v1/config', async req => ({ allowRegistration, ...processingSettings.value, maxUploadBytes, maxBookPages: MAX_BOOK_PAGES, maxImageBytes: MAX_IMAGE_BYTES, maxEpubBytes: MAX_EPUB_BYTES, uploadChunkBytes: chunkSize, uploadProtocol:2, maxUploadFiles:1000, uploadSessionHours: 24, analytics,
    version: packageInfo.version, radioEnabled:radioEnabledFor(req), radioStations, radioAutodj:radioStations, radioCrossfade:radioStations, radioFm:radioFm?fmCapabilities(fmClips):null, radioDynamic:dynamicEnabled, playbackHandoff:true, transferQueue:true, manualTransferStart:true, uploadPreview:true, androidApkUrl: updatesPath?'/api/v1/app-updates/android/latest.apk':"https://github.com/SUIREN-KazutoHashimoto/Mirea/releases" }));
  app.post('/api/v1/auth/register', { ...authLimits, schema: { body: object({ email, password, name: text(80),remember:{type:'boolean',default:true} },['email','password','name']) } }, async (req, reply) => {
    if (!allowRegistration) throw httpError(403, '新規登録は現在停止しています。');
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const name = req.body.name.trim();
    if (!name) throw httpError(400, '表示名を入力してください。');
    const passwordHash = await hashPassword(req.body.password);
    const user = { id: randomUUID(), email: normalizedEmail, name };
    try {
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(user.id, user.email, user.name, passwordHash, Date.now());
    } catch (err) {
      if (err.code === 'ERR_SQLITE_ERROR' && err.message.includes('UNIQUE')) throw httpError(409, 'このメールアドレスは登録済みです。');
      throw err;
    }
    return reply.code(201).send(loginResult(user,reply,req.body.remember));
  });
  app.post('/api/v1/auth/login', { ...authLimits, schema: { body: credentials } }, async (req,reply) => {
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(req.body.email.trim().toLowerCase());
    const valid = await verifyPassword(req.body.password, user?.password_hash ?? dummyHash);
    if (!user || !valid || !adminAccess.enabled(user.id)) throw httpError(401, 'メールアドレスまたはパスワードが違います。');
    return loginResult(user,reply,req.body.remember);
  });
  app.get('/api/v1/auth/me', auth, async req => ({ user: req.user }));
  app.get('/api/v1/history',auth,async req=>{
    const rows=db.prepare(`SELECT i.*,s.name AS shelfName,m.role,MAX(v.last_received_at) AS lastSeenAt FROM analytics_views v JOIN items i ON i.id=v.asset_id JOIN shelves s ON s.id=i.shelf_id JOIN memberships m ON m.shelf_id=i.shelf_id AND m.user_id=? WHERE v.user_id=? AND s.private=0 AND v.context='viewer' AND v.counted=1 AND v.first_received_at>COALESCE((SELECT hidden_at FROM history_hidden h WHERE h.user_id=v.user_id AND h.asset_id=v.asset_id),0) GROUP BY i.id ORDER BY lastSeenAt DESC,i.id LIMIT 1000`).all(req.user.id,req.user.id);
    const progress=new Map(db.prepare('SELECT * FROM asset_progress WHERE user_id=? AND asset_id IN (SELECT value FROM json_each(?))').all(req.user.id,JSON.stringify(rows.map(row=>row.id))).map(row=>[row.asset_id,publicProgress(row)]));
    return {items:publicItem.batch(rows).map((item,index)=>({...item,shelfName:rows[index].shelfName,role:rows[index].role,lastSeenAt:rows[index].lastSeenAt,progress:progress.get(item.id)??null}))};
  });
  app.post('/api/v1/auth/logout', auth, async (req, reply) => {
    db.prepare('DELETE FROM sessions WHERE id=?').run(req.session.id);
    clearRememberCookie(reply);
    return reply.code(204).send();
  });
  registerLibraryCatalog(app,{db,authenticate,publicItem});
  app.get('/api/v1/shelves', auth, async req => ({ shelves: db.prepare(`
    SELECT s.*, m.role, (SELECT COUNT(*) FROM items i WHERE i.shelf_id=s.id) AS itemCount,
      (SELECT COUNT(*) FROM memberships n WHERE n.shelf_id=s.id) AS memberCount
    FROM shelves s JOIN memberships m ON m.shelf_id=s.id WHERE m.user_id=? ORDER BY s.created_at DESC, s.id
  `).all(req.user.id) }));
  app.post('/api/v1/shelves', { ...auth, schema: { body: object({ name: text(100), description: text(500, 0) }, ['name']) } }, async (req, reply) => {
    const name = req.body.name.trim();
    if (!name) throw httpError(400, '本棚の名前を入力してください。');
    const id = randomUUID();
    transaction(db, () => {
      db.prepare('INSERT INTO shelves(id,name,description,created_at) VALUES (?, ?, ?, ?)').run(id, name, req.body.description?.trim() ?? '', Date.now());
      db.prepare('INSERT INTO memberships VALUES (?, ?, ?)').run(id, req.user.id, 'owner');
    });
    return reply.code(201).send({ id });
  });
  app.get('/api/v1/shelves/:id/members', auth, async req => {
    membership(req.params.id, req.user.id, ['owner']);
    return { members: db.prepare(`SELECT u.id, u.email, u.name, m.role FROM memberships m JOIN users u ON u.id=m.user_id
      WHERE m.shelf_id=? ORDER BY m.role, u.name`).all(req.params.id) };
  });
  app.post('/api/v1/shelves/:id/members', { ...auth, schema: { body: object({ email, role: memberRole }) } }, async (req, reply) => {
    membership(req.params.id, req.user.id, ['owner']);
    const user = db.prepare('SELECT id FROM users WHERE email=?').get(req.body.email.trim().toLowerCase());
    if (!user) throw httpError(404, '登録済みのアカウントを指定してください。');
    if (db.prepare('SELECT 1 FROM memberships WHERE shelf_id=? AND user_id=?').get(req.params.id, user.id)) {
      throw httpError(409, 'このアカウントはすでに本棚に参加しています。');
    }
    db.prepare('INSERT INTO memberships VALUES (?, ?, ?)').run(req.params.id, user.id, req.body.role);
    return reply.code(201).send({ id: user.id });
  });
  app.patch('/api/v1/shelves/:id/members/:userId', { ...auth, schema: { body: object({ role: memberRole }) } }, async (req, reply) => {
    membership(req.params.id, req.user.id, ['owner']);
    const result = db.prepare("UPDATE memberships SET role=? WHERE shelf_id=? AND user_id=? AND role!='owner'").run(req.body.role, req.params.id, req.params.userId);
    if (!result.changes) throw httpError(400, '管理者の権限変更、または存在しないメンバーの更新はできません。');
    return reply.code(204).send();
  });
  app.delete('/api/v1/shelves/:id/members/:userId', auth, async (req, reply) => {
    membership(req.params.id, req.user.id, ['owner']);
    const result = db.prepare("DELETE FROM memberships WHERE shelf_id=? AND user_id=? AND role!='owner'").run(req.params.id, req.params.userId);
    if (!result.changes) throw httpError(400, '管理者の解除、または存在しないメンバーの解除はできません。');
    return reply.code(204).send();
  });
  app.get('/api/v1/shelves/:id/items', auth, async req => {
    const role = membership(req.params.id, req.user.id);
    const shelf = db.prepare('SELECT * FROM shelves WHERE id=?').get(req.params.id);
    const progress=new Map(db.prepare(`SELECT p.* FROM asset_progress p JOIN items i ON i.id=p.asset_id WHERE p.user_id=? AND i.shelf_id=?`).all(req.user.id,req.params.id).map(row=>[row.asset_id,publicProgress(row)]));
    const series=shelfSeriesMembership(db,req.params.id);
    return { shelf: { ...shelf, role }, pendingUploads:pendingShelfUploads(db,req.params.id), series:shelfSeries(db,req.params.id), items:publicItem.batch(db.prepare('SELECT * FROM items WHERE shelf_id=? ORDER BY created_at DESC, id').all(req.params.id)).map(item=>({...item,series:series.get(item.id)??null,progress:progress.get(item.id)??null})) };
  });
  await registerCustomThumbnails(app,{db,thumbnailDir,media,authenticate,findItem,membership});
  registerImageDisplays(app,{db,authenticate,findItem,requireShelfUnlock,booksDir,media});
  mediaPipeline=await createMediaPipeline(app,{db,media,videoTranscoder,audioTranscoder,jobPool,originalDir,uploadDir,thumbnailDir,previewDir,videoDir,stagingDir,adminAccess,maintenance});
  const uploads = await registerResumableUploads(app, {
    db, media, videoTranscoder, audioTranscoder, uploadDir, stagingDir, booksDir, thumbnailDir, videoDir, originalDir, previewDir, authenticate, membership, maxUploadBytes, chunkSize, publicItem,adminAccess,maintenance,processingSettings,jobPool,mediaPipeline
  });
  registerVideoStreams(app,{db,videoDir,authenticate,findItem});
  registerAccounts(app, { db, authenticate, membership, loginResult, cleanupUploads: uploads.cleanupUploads, rateLimit: options.rateLimit,adminAccess });
  const videoPreviews = await registerVideoPreviews(app, { db, media, dataDir, uploadDir, authenticate, findItem,jobPool });
    const navigation = await registerVideoNavigation(app,{db,uploadDir,originalDir,videoDir,authenticate,findItem,membership,maintenance,rateLimit:options.rateLimit,jobPool,generateNavigation:options.generateNavigation});
  const ai=await registerAi(app,{db,dataDir,uploadDir,booksDir,originalDir,videoDir,publicItem,authenticate,findItem,membership,requireShelfUnlock,adminAccess,maintenance,jobPool,options});
  async function removeAssetFiles(item){await ai.cancelAsset(item.id);await mediaPipeline.cancel(item.id);return Promise.allSettled([
    removeItemDirectory(stagingDir,item.id),
    item.mime_type===IMAGE_BOOK_MIME?removeItemDirectory(booksDir,item.id):unlink(join(uploadDir,item.id)),
    ...(item.mime_type===EPUB_MIME?[removeItemDirectory(booksDir,item.id)]:[]),unlink(join(thumbnailDir,item.id+'.jpg')),unlink(join(thumbnailDir,item.id+'.webp')),
    videoPreviews.remove(item.id),removeItemDirectory(videoDir,item.id),unlink(join(originalDir,item.id))
  ]);}
  registerShelfManagement(app,{db,authenticate,membership,maintenance,removeFiles:removeAssetFiles,cleanupUploads:uploads.cleanupUploads,adminAccess,rateLimit:options.rateLimit});
  const adminJobs=await registerAdminJobs(app,{db,authenticate,findItem,adminAccess,media,videoTranscoder,uploadDir,booksDir,thumbnailDir,previewDir,videoDir,originalDir,dataDir,uploads,maintenance,videoPreviews,ensureThumbnail,jobPool,mediaPipeline,navigation,requireShelfUnlock,rateLimit:options.rateLimit});
  registerAdmin(app,{db,adminAccess,uploads,rateLimit:options.rateLimit,dataDir,mediaDir});
  maintenance.setBusy(()=>uploads.busy||mediaPipeline.busy||adminJobs.busy||videoPreviews.busy||navigation.busy||media.busy||ai.busy);
  await registerAdminCleanup(app,{db,dataDir,mediaDir,adminAccess,maintenance,options});
  registerAdminReset(app,{db,storage,adminAccess,maintenance,reset,options});
  await registerAdminBackups(app,{db,dataDir,mediaDir,adminAccess,maintenance,options,operationalSettings});
  await registerRecovery(app,{db,prepared:preparedRecovery,version:packageInfo.version,adminAccess,maintenance,options});
  await registerServerUpdates(app,{adminAccess,maintenance,options:{...options,storageSeparated:storage.separate}});
  // onClose runs in reverse order: stop encoders before waiting for either
  // upload or admin queues, so running jobs can persist a resumable state.
  app.addHook('onClose',async()=>{videoTranscoder.close();audioTranscoder.close();});
  analytics = await registerAnalytics(app, { db, authenticate, membership, findItem, options:{...options,analyticsEnabled:options.analyticsEnabled??operationalSettings.value.analyticsEnabled},adminAccess });
  registerProgress(app,{db,authenticate,findItem,options});
  registerPlaybackHandoff(app,{db,authenticate,findItem,publicItem,options});
  registerSeries(app,{db,authenticate,membership,findItem,publicItem,removeAssetFiles,uploads});
  registerNameIntegrity(app,{db,authenticate,membership,findItem,publicItem});
  registerUploadPreview(app,{db,authenticate,membership});
  registerPlaylists(app,{db,authenticate,findItem,publicItem});
  try{await registerDownloads(app,{db,dataDir,uploadDir,booksDir,videoDir,authenticate,findItem,options});}catch(error){await app.close();throw error;}
  app.post('/api/v1/shelves/:id/items', auth, async (req, reply) => {
    membership(req.params.id, req.user.id, ['owner', 'editor']);
    const id = randomUUID();
    const stage = join(stagingDir, id);
    await mkdir(stage, { mode: 0o700 });
    const finalPath = join(uploadDir, id);
    const finalThumbnail = join(thumbnailDir, `${id}.jpg`);
    const pages = [];
    const files = [];
    let title = '', retainOriginal=true;
    let receivedBytes = 0, size = 0;
    let isImageBook = false;
    try {
      for await (const part of req.parts()) {
        if (part.type === 'field') {
          if(part.fieldname==='retainOriginal'&&!part.valueTruncated){if(!['true','false'].includes(String(part.value)))throw httpError(400,'原本保持の指定が不正です。');retainOriginal=String(part.value)==='true';continue;}
          if (part.fieldname !== 'title' || part.valueTruncated) throw httpError(400, 'タイトルが不正です。');
          title = String(part.value).trim();
          continue;
        }
        const isImage = IMAGE_TYPES.includes(part.mimetype);
        if (part.fieldname !== 'file' || !['application/pdf', EPUB_MIME, ...VIDEO_TYPES, ...AUDIO_TYPES, ...IMAGE_TYPES].includes(part.mimetype)) {
          part.file.resume();
          throw httpError(415, 'PDF・EPUB・動画・音声、またはJPEG・PNG・WebP画像を選択してください。');
        }
        if (files.length && (!isImage || !isImageBook)) {
          part.file.resume();
          throw httpError(400, 'PDF・EPUB・動画・音声は1ファイルずつ、画像の本は画像だけを選択してください。');
        }
        isImageBook = isImage;
        const number = files.length + 1;
        const rawPath = join(stage, `raw-${number}`);
        const file = { filename: (part.filename ?? 'file').replaceAll('\\', '/').split('/').pop().slice(0, 255), mime: part.mimetype };
        let fileSize = 0, head = Buffer.alloc(0);
        const inspect = new Transform({ transform(chunk, _encoding, callback) {
          receivedBytes += chunk.length;
          fileSize += chunk.length;
          if (file.mime===EPUB_MIME && fileSize>MAX_EPUB_BYTES) return callback(httpError(413,'EPUBは64 MiB以下にしてください。'));
          if (receivedBytes > maxUploadBytes || (isImage && fileSize > MAX_IMAGE_BYTES)) {
            return callback(httpError(413, isImage && fileSize > MAX_IMAGE_BYTES ? '画像は1枚100 MiB以下にしてください。' : 'アップロードの合計サイズ上限を超えています。'));
          }
          if (head.length < 16) head = Buffer.concat([head, chunk.subarray(0, 16 - head.length)]);
          callback(null, chunk);
        } });
        await pipeline(part.file, inspect, createWriteStream(rawPath, { flags: 'wx', mode: 0o600 }));
        if (part.file.truncated) throw httpError(413, 'ファイルのサイズ上限を超えています。');
        if (!fileSize) throw httpError(400, '空のファイルは登録できません。');
        if (!matchesFileType(file.mime, head)) throw httpError(415, 'ファイルの内容と形式が一致しません。');
        file.size=fileSize;
        files.push(file);
        if (isImage) {
          const result = await media.validateImage(rawPath);
          await rename(rawPath, join(stage, `${number}.${imageExtension(file.mime)}`));
          size += result.size;
          if (size > maxUploadBytes) throw httpError(413, '本の合計サイズが上限を超えています。');
          pages.push({ number, filename: file.filename, mime: file.mime, ...result });
        } else size = fileSize;
      }
      if (!files.length) throw httpError(400, 'ファイルを選択してください。');
      const uploaded = files[0];
      title = (title || uploaded.filename.replace(/\.[^.]+$/, '')).trim().normalize('NFC');
      if (!title || title.length > 200) throw httpError(400, 'タイトルは1〜200文字で入力してください。');
      if(isTimedMime(uploaded.mime)){
        authenticate(req);membership(req.params.id,req.user.id,['owner','editor']);
        const item=await uploads.publishMultipartMedia({id,shelfId:req.params.id,userId:req.user.id,sessionId:req.session.id,title,file:uploaded,retainOriginal});
        return reply.code(201).send({item});
      }
      const thumbnail = await media.thumbnail(join(stage, isImageBook ? `1.${imageExtension(uploaded.mime)}` : 'raw-1'), uploaded.mime, join(stage, 'thumbnail.jpg'), uploaded.mime===EPUB_MIME?join(stage,'book.json'):undefined);
      // Uploads can take a long time; recheck revoked sessions and membership before publishing.
      authenticate(req);
      membership(req.params.id, req.user.id, ['owner', 'editor']);
      await moveStorage(join(stage, 'thumbnail.jpg'), finalThumbnail);
      if (isImageBook) await rename(stage, join(booksDir, id));
      else {
        await rename(join(stage, 'raw-1'), finalPath);
        if (uploaded.mime===EPUB_MIME) await rename(stage,join(booksDir,id));
        else await removeItemDirectory(stagingDir, id);
      }
      // Recheck after the last asynchronous operation, immediately before the database write.
      authenticate(req);
      membership(req.params.id, req.user.id, ['owner', 'editor']);
      transaction(db, () => {
        assertAssetChanges(db,req.params.id,[{id,title,parentId:null}]);
        db.prepare(`INSERT INTO items (id, shelf_id, title, filename, mime_type, size, uploaded_by, created_at, page_count, thumbnail_ready)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`).run(id, req.params.id, title, uploaded.filename, isImageBook ? IMAGE_BOOK_MIME : uploaded.mime, size, req.user.id, Date.now(), isImageBook ? pages.length : thumbnail.pageCount);
        const insertPage = db.prepare('INSERT INTO image_pages VALUES (?, ?, ?, ?, ?, ?, ?)');
        for (const page of pages) insertPage.run(id, page.number, page.filename, page.size, page.width, page.height, page.mime);
      });
      return reply.code(201).send({ item: publicItem(db.prepare('SELECT * FROM items WHERE id=?').get(id)) });
    } catch (error) {
      await Promise.allSettled([removeItemDirectory(stagingDir, id), removeItemDirectory(booksDir, id), unlink(finalPath), unlink(finalThumbnail)]);
      throw error;
    }
  });
  app.delete('/api/v1/items/:id', auth, async (req, reply) => {
    const item = findItem(req.params.id, req.user.id, ['owner', 'editor']);
    await uploads.cancelForDeletion([item.id]);
    // Remove access first, then remove the underlying file. Open streams may finish.
    db.prepare('DELETE FROM items WHERE id=?').run(req.params.id);
    const results = await removeAssetFiles(item);
    for (const result of results) if (result.status === 'rejected' && result.reason.code !== 'ENOENT') req.log.error({ err: result.reason }, 'Orphan file requires cleanup');
    return reply.code(204).send();
  });
  app.route({ method: ['GET', 'HEAD'], url: '/api/v1/items/:id/thumbnail', ...auth, handler: async (req, reply) => {
    const item = findItem(req.params.id, req.user.id);
    const path = await thumbnailWebp(await ensureThumbnail(item));
    authenticate(req);
    findItem(item.id, req.user.id);
    reply.type('image/webp');
    if (req.method === 'HEAD') return reply.send();
    return reply.send(createReadStream(path));
  } });
  app.get('/api/v1/items/:id/pages', auth, async req => {
    const item = findItem(req.params.id, req.user.id);
    if (item.mime_type !== IMAGE_BOOK_MIME) throw httpError(400, '画像の本ではありません。');
    return { item: publicItem(item), pages: db.prepare('SELECT * FROM image_pages WHERE item_id=? ORDER BY page_number').all(item.id).map(page => ({
      number: page.page_number, filename: page.filename, mimeType: page.mime_type, size: page.size, width: page.width, height: page.height,...pageDisplayInfo(item.id,page),
      url: `/api/v1/items/${item.id}/pages/${page.page_number}/content`
    })) };
  });
  app.route({method:['GET','HEAD'],url:'/api/v1/items/:id/epub',...auth,handler:async(req,reply)=>{
    const item=findItem(req.params.id,req.user.id);
    if(item.mime_type!==EPUB_MIME)throw httpError(400,'EPUBではありません。');
    const path=join(booksDir,item.id,'book.json');
    const info=await stat(path).catch(()=>{throw httpError(404,'EPUBの閲覧データが見つかりません。');});
    authenticate(req);
    findItem(item.id,req.user.id);
    reply.type(EPUB_BUNDLE_MIME).header('Content-Length',info.size);
    return req.method==='HEAD'?reply.send():reply.send(createReadStream(path));
  }});
  app.route({ method: ['GET', 'HEAD'], url: '/api/v1/items/:id/pages/:number/content', ...auth, handler: async (req, reply) => {
    const item = findItem(req.params.id, req.user.id);
    if (item.mime_type !== IMAGE_BOOK_MIME || !/^[1-9]\d{0,3}$/.test(req.params.number)) throw httpError(404, 'ページが見つかりません。');
    const page = db.prepare('SELECT * FROM image_pages WHERE item_id=? AND page_number=?').get(item.id, Number(req.params.number));
    if (!page) throw httpError(404, 'ページが見つかりません。');
    reply.type(page.mime_type).header('Content-Length', page.size);
    if (req.method === 'HEAD') return reply.send();
    return reply.send(createReadStream(join(booksDir, item.id, `${page.page_number}.${imageExtension(page.mime_type)}`)));
  } });
  app.post('/api/v1/items/:id/playback-ticket', auth, async req => {
    const item = findItem(req.params.id, req.user.id);
    if (item.mime_type === IMAGE_BOOK_MIME) throw httpError(400, '画像の本はページビューアで開いてください。');
    const previous=req.body?.ticket;
    if(previous!==undefined&&(typeof previous!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(previous)))throw httpError(400,'再生情報が不正です。');
    const existing=previous&&db.prepare(`SELECT t.*,g.generation FROM playback_tickets t LEFT JOIN playback_generations g ON g.token_hash=t.token_hash
      WHERE t.token_hash=? AND t.session_id=? AND t.item_id=? AND t.expires_at>?`).get(hashToken(previous),req.session.id,item.id,Date.now());
    if(previous&&!existing)throw httpError(409,'再生URLを更新できません。プレイヤーから開き直してください。');
    const {source,metadata}=playbackSource(db,item,storage,existing?.generation);
    if(existing?.generation==='source')await access(source.path).catch(()=>{throw httpError(409,'再生中の原本が見つかりません。開き直してください。');});
    const token = previous??newToken();
    const expiresAt = Math.min(Date.now() + (source.original?7*3600000:TICKET_MS), req.session.expires_at);
    if(existing)db.prepare('UPDATE playback_tickets SET expires_at=? WHERE token_hash=?').run(expiresAt,hashToken(token));
    else db.prepare('INSERT INTO playback_tickets VALUES (?, ?, ?, ?)').run(hashToken(token), req.session.id, req.params.id, expiresAt);
    if(!existing&&(source.original||metadata))db.prepare('INSERT INTO playback_generations VALUES(?,?)').run(hashToken(token),source.original?'source':metadata.generation??'base');
    return { url: `/api/v1/items/${req.params.id}/content?ticket=${token}`, expiresAt,size:source.size,mimeType:source.mimeType,original:source.original,
      ...(metadata?{hlsUrl:`/api/v1/items/${item.id}/hls/master.m3u8?ticket=${token}`,renditions:metadata.renditions.map(({quality,width,height,size})=>({quality,width,height,size}))}:{}) };
  });
  app.route({ method: ['GET', 'HEAD'], url: '/api/v1/items/:id/content', handler: async (req, reply) => {
    let userId,generation;
    if (req.headers.authorization&&!req.query.ticket) {
      authenticate(req);
      userId = req.user.id;
    } else {
      const token = typeof req.query.ticket === 'string' && /^[A-Za-z0-9_-]{43}$/.test(req.query.ticket) ? req.query.ticket : '';
      const ticket = token && db.prepare(`SELECT s.user_id FROM playback_tickets t JOIN sessions s ON s.id=t.session_id
        WHERE t.token_hash=? AND t.item_id=? AND t.expires_at>? AND s.expires_at>?`).get(hashToken(token), req.params.id, Date.now(), Date.now());
      if (!ticket) throw httpError(401, '閲覧用URLの期限が切れています。もう一度開いてください。');
      userId = ticket.user_id;
      generation=db.prepare('SELECT generation FROM playback_generations WHERE token_hash=?').get(hashToken(token))?.generation;
    }
    const item = findItem(req.params.id, userId);
    if (item.mime_type === IMAGE_BOOK_MIME) throw httpError(400, '画像の本はページビューアで開いてください。');
    const {source}=playbackSource(db,item,storage,generation);
    await access(source.path).catch(() => { throw httpError(404, 'ファイルが見つかりません。'); });
    // Membership is checked again after I/O so revocations cannot race this response.
    findItem(req.params.id, userId);
    let range;
    try { range = parseRange(req.headers.range, source.size); }
    catch (error) { reply.header('Content-Range', `bytes */${source.size}`); throw error; }
    reply.header('Content-Type', source.mimeType);
    reply.header('Accept-Ranges', 'bytes');
    reply.header('Content-Disposition', `inline; filename="media"; filename*=UTF-8''${encodeURIComponent(item.filename).replace(/['()]/g, c => '%' + c.charCodeAt(0).toString(16))}`);
    reply.header('Content-Length', range ? range.end - range.start + 1 : source.size);
    if (range) reply.code(206).header('Content-Range', `bytes ${range.start}-${range.end}/${source.size}`);
    if (req.method === 'HEAD') return reply.send();
    return reply.send(createReadStream(source.path, range ?? {}));
  } });
  const webRoot = options.webRoot ?? fileURLToPath(new URL('../dist/', import.meta.url));
  try {
    await access(join(webRoot, 'index.html'));
    await app.register(fastifyStatic, { root: webRoot, prefix: '/', dotfiles: 'deny' });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try{await preparedRecovery.commit();}catch(error){await app.close();throw error;}
  return app;
}
