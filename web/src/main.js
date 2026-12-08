import { createPlaybackHandoff,handoffContext } from './playback-handoff.js';
import {openRadio} from './radio.js';
import {renderMediaCard} from './media-card.js';
import {openStationDirectory,openStationLink} from './radio-stations.js';
import {mountErrorDiagnostics,openErrorDiagnostics,recordClientError} from './error-diagnostics.js';
import {patchCollection} from './collection-patch.js';
import {openAbout} from './about.js';
import {openAssetContextMenu} from './asset-context-menu.js';
import {mountCollectionDrop} from './collection-drop.js';
import {mountUploadLeaveGuard} from './upload-leave-guard.js';
import {requestDialogClose} from './unsaved-changes.js';
import {createLibraryHistory} from './library-history.js';
import {bindPlaybackResume,forgetPlayback,restoreStoppedPlayback,clearPlaybackPresentation} from './playback-resume.js';
import {createMediaPreloader} from './media-preload.js';
import {createBookPreloader} from './book-preload.js';
import {playlistContext} from './playlist-context.js';
import {playlistKind} from '../../server/playlist-kind.js';
import './workspace-improvements.css';
import './error-diagnostics.css';
import {renderNameIntegrity} from './name-integrity.js';
import {openAssetRename} from './asset-rename.js';
import './name-integrity.css';
import './style.css';
import './brand.css';
import './app-launch.css';
import {showAppLaunch} from './app-launch.js';
import {connectionBudget} from './connection-budget.js';
import {libraryBackAction} from './library-back.js';
import {brandMarkup} from './brand.js';
import './workspace.css';
import './immersive.css';
import './audio-player.css';
import './equalizer.css';
import { api, sessionRevision, isOfflineSession, markSessionOffline, reconnectSession, rememberOfflineConfig, native, getEndpoint, setEndpoint, getSession, setSession, initializeSession, upload, absoluteUrl, authenticatedBlob } from './api.js';
import { openImageBook } from './image-reader.js';
import { App } from '@capacitor/app';
import { mountVideoPreviews } from './video-previews.js';
import { configureAnalytics, startAnalytics, stopAnalytics, clearAccountAnalytics, flushAnalytics, trackAsset, analyticsNativeState } from './analytics.js';
import { openAnalytics } from './analytics-ui.js';
import { openProgress,bindVideoProgress,progressNativeState,flushProgress,clearAccountProgress,syncStoredProgress,cachedProgress } from './progress.js';
import { downloadToDevice,listDownloads,removeDownload,openDownloaded,closeDownloads,clearAccountDownloads,downloadsNativeState,syncDownloads,ensureDownloadWorker,downloadedThumbnail,syncNativeDownloads,refreshDownloadedAnalysis } from './downloads.js';
import {openSeriesBulk} from './series-bulk.js';
import { openSeriesManager,mountSeriesNavigation,seriesNativeState } from './series-ui.js';
import {syncAppearance,syncDrawerGesture} from './native-appearance.js';
import { createTheme } from './theme.js';
import { openSettings } from './settings.js';
import { createViewerScreen } from './viewer-shell.js';
import {createCatalogClient} from './catalog-client.js';
import { initializeNativePlayback,openNativePlayback,refreshNativePlayback,pauseNativeForRadio } from './native-playback.js';
import { NativePlayer,nativePlayerAvailable } from './native-player-bridge.js';
import { mountVideoPlayer } from './video-player.js';
import {loadVideoNavigation} from './video-navigation.js';
import './video-navigation.css';
import {openNavigationEditor} from './video-navigation-editor.js';
import {createPlaybackOrder,loadPlaybackModes,savePlaybackModes} from './playback-order.js';
import {loadQualityPreference,saveQualityPreference,mountNetworkQuality} from './quality-preference.js';
import { isTimedKind } from '../../server/audio-types.js';
import {openUploadDialog} from './upload-ui.js';
import {openThumbnailEditor} from './thumbnail-ui.js';
import {nativeTransfersAvailable,NativeTransfer,refreshNativeTransfers,requestTransferNotifications} from './native-transfers.js';
import {openTransferCenter,transferRows} from './transfer-manager.js';
import {collectionEntries} from './library-collection.js';
import {SORTS,compareCollection,collectionSortKey,createCollectionSortPreferences} from './collection-sort.js';
import {mountLibraryPanels} from './library-panels.js';
import {playlistEntries,mountPlaylistEditor} from './playlist-ui.js';
import './playlists.css';
import {trackTransfer} from './transfer-manager.js';
import './collection-groups.css';
import {mountCollectionView} from './collection-view.js';
import {seriesPath,isInSeries} from './series-tree.js';
import { beginUpdateActivity } from './update-busy.js';
import { initializeAppUpdates, refreshAppUpdates, appUpdatesEndpointChanged, mountAppUpdates, openAppUpdates,configureStartupUpdates } from './app-updates.js';
import './app-updates.css';
import {openAdmin} from './admin.js';
import './admin.css';
import './library-layout.css';
import {offlineIdentity,offlineVault,offlinePartition} from './offline-vault.js';
import {offlineCatalog,offlineCollection,offlineSeriesContext} from './offline-catalog.js';
import './offline-catalog.css';
import {showShelfMenu} from './shelf-menu.js';
import {configurePrivateShelves,requirePrivateShelf} from './private-shelves.js';
configurePrivateShelves({api,getSession,getEndpoint,isOffline:isOfflineSession,dialog,getShelf:id=>shelves.find(s=>s.id===id)});
import {mountLibraryDrawer,mountAssetHold} from './library-interactions.js';
import {downloadableSnapshot,runBulkDownloads} from './bulk-downloads.js';
import './library-mobile.css';
import './collection-view.css';
import './custom-thumbnails.css';
import {pollLibrary,mountLibraryRefresh,shouldRefreshCatalog} from './library-refresh.js';
import './library-refresh.css';
import './playback-dock.css';
import {createPwaInstall,mountPwaInstall} from './pwa-install.js';
import './pwa.css';
import './forms.css';
import './management.css';
import './player-improvements.css';
import './ai.css';
import './library-controls.css';
import {openAiAsset} from './ai-ui.js';
import {mountAiPlayer} from './ai-player.js';
import {mountAiReader} from './ai-reader.js';
import {openAiBatch,openAiJobs} from './ai-jobs-ui.js';
import {openOwnedJobs} from './owned-jobs-ui.js';
import {openAiTagBulk,openAiTagDictionary} from './ai-tag-ui.js';
import {mountAiLibrary,openShelfAi} from './ai-library.js';
let aiLibrary;
const openAiDetails=item=>openAiAsset({item,api,dialog,esc,openAt:(asset,location)=>openViewer(asset,{location}).catch(report)});

function updateTransferCount(){const badge=document.querySelector('.transfer-count');if(badge)badge.textContent=transferRows().filter(r=>r.state==='running').length||'';}
window.addEventListener('mirea:transferchange',updateTransferCount);
mountUploadLeaveGuard({hasPending:()=>transferRows().some(row=>row.direction==='upload'&&['queued','running'].includes(row.state))});
const theme = createTheme({changed:syncAppearance});
document.documentElement.classList.toggle('native-app',native);
const finishAppLaunch=showAppLaunch({native});
const pwa=createPwaInstall({native,ensureWorker:ensureDownloadWorker});
if(!native&&!import.meta.env.DEV)void pwa.prepare();
let disposeAuthPwa;
const defaultApkUrl = 'https://github.com/SUIREN-KazutoHashimoto/Mirea/releases';
const currentApkUrl=()=>config.androidApkUrl?.startsWith('/api/v1/app-updates/')?absoluteUrl(config.androidApkUrl):config.androidApkUrl||defaultApkUrl;

const root = document.querySelector('#app');
root.addEventListener('click',event=>{if(event.target.closest('a.brand')){event.preventDefault();openAbout({dialog,serverVersion:config.version,esc});}});
const roleName = { owner: '管理者', editor: '編集者', viewer: '閲覧者' };
const icons = {
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  library: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="11" y="4" width="4" height="16" rx="1"/><path d="m18 4 4 15-4 1-4-15"/>',
  shelf: '<path d="M4 5v15h16V5M2 20h20M8 4v12m4-10v10m4-11 2 11M4 16h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  book: '<path d="M4 3h12l4 4v14H4zM16 3v5h4M8 12h8M8 16h6"/>',
  video: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
  audio: '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  logout: '<path d="M9 4H4v16h5m6-13 5 5-5 5M8 12h12"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M6 8a7 7 0 0 1 12-2l2 3M4 15l2 3a7 7 0 0 0 12-2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
function icon(name, className = '') { return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.library}</svg>`; }
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bytes = n => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(1)} GB`;
const date = timestamp => new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(timestamp);
let config = { allowRegistration: true, maxUploadBytes: 2147483648, maxBookPages: 1000, maxImageBytes: 100 * 1024 * 1024 };
let shelves = [], items = [], activeShelf = null, filter = 'all', search = '', sort = 'recent', loadGeneration = 0;
let libraryPanels,sortScope='',playbackHandoff;
const sortContext=()=>({server:getEndpoint()||location.origin,userId:getSession()?.user.id,shelfId:activeShelf,seriesId:activeSeries,playlistId:activePlaylist,history:historyMode});
const sortPreferences=createCollectionSortPreferences({context:sortContext});
function refreshCollectionSort(){const key=collectionSortKey(sortContext());if(key===sortScope)return;sortScope=key;sort=sortPreferences.load(activeSeries&&activeSeries!=='ungrouped'||activePlaylist&&activePlaylist!=='index'?'series':'recent');}
let playlists=[],activePlaylist='',playlistDraft=null,catalogBulkBusy=false,catalogBulkController;
let series=[],activeSeries='',seriesReturnView,historyMode=false,historyRows=[];
let historyCacheWrite=Promise.resolve();
function cacheRecentHistory(rows){const ctx=catalogContext();if(!ctx.partition)return;const snapshot=rows.map(row=>({id:row.id,lastSeenAt:row.lastSeenAt}));historyCacheWrite=historyCacheWrite.catch(()=>{}).then(async()=>{if(ctx.current())await(await offlineVault()).seal(ctx.partition,'reading-history',snapshot);});historyCacheWrite.catch(()=>{});}
async function loadRecentHistory(){const ctx=catalogContext();await historyCacheWrite.catch(()=>{});const saved=ctx.partition?await(await offlineVault()).unseal(ctx.partition,'reading-history').catch(()=>[]):[];if(!ctx.current())return [];const known=new Map(items.map(item=>[item.id,item]));return (Array.isArray(saved)?saved:[]).filter(row=>known.has(row.id)&&Number.isFinite(row.lastSeenAt)&&!shelves.find(s=>s.id===known.get(row.id).shelfId)?.private).map(row=>({...known.get(row.id),lastSeenAt:row.lastSeenAt}));}
let libraryPoll,pullRefresh,refreshBusy=false,librarySnapshot='',offlineLibrary=false,synchronizing,offlineLibraryData,metadataCacheWarning=false,catalogRequest;
const catalogClient=createCatalogClient({request:api,scope:()=>`${getEndpoint()}|${getSession()?.user.id}|${sessionRevision()}`});
let seriesContinuous=true,appDrawer,cardGestures,collectionDrop,displayedItems=[];
let collectionView,collectionLimit=100,collectionScope='';const collectionLocations=new Map();
const collectionKey=()=>JSON.stringify([getEndpoint(),getSession()?.user.id,activeShelf,activeSeries,activePlaylist,historyMode,filter,search,sort]);
function rememberCollectionLocation(){collectionLocations.set(collectionKey(),{limit:collectionLimit,y:window.scrollY,main:document.querySelector('.main-content')?.scrollTop??0});}
function restoreCollectionLocation(){const saved=collectionLocations.get(collectionKey());if(!saved)return false;requestAnimationFrame(()=>{window.scrollTo({top:saved.y,behavior:'instant'});const main=document.querySelector('.main-content');if(main)main.scrollTop=saved.main;});return true;}
const libraryHistory=native?{ready:async()=>{},begin:()=>()=>{},update(){},closedViewer(){}}:createLibraryHistory({scope:()=>getSession()?`${getEndpoint()}|${getSession().user.id}`:null,read:()=>({shelf:activeShelf,series:activeSeries,playlist:activePlaylist,history:historyMode,filter,search,sort,limit:collectionLimit,y:window.scrollY,main:document.querySelector('.main-content')?.scrollTop??0,viewer:document.querySelector('.viewer-screen:not([style*="display: none"])')?.dataset.assetId??null}),restore:restoreLibraryView,onError:report});
async function restoreLibraryView(view,{isCurrent=()=>true}={}){
  if(!view||!getSession()||!document.querySelector('#items')||!isCurrent())return;
  for(const modal of [...document.querySelectorAll('dialog[open]')].reverse()){if(modal.requestClose){if(!modal.requestClose())return;}else modal.close();}
  const ctx=catalogContext();for(const screen of document.querySelectorAll('.viewer-screen'))if(screen.dataset.assetId!==view.viewer)screen.requestReturn?.();
  await selectShelf(shelves.some(s=>s.id===view.shelf)?view.shelf:null);if(!ctx.current()||!isCurrent())return;
  if(view.history)await openRecentHistory();else if(view.playlist==='index'||playlists.some(p=>p.id===view.playlist))await openPlaylistView(view.playlist);
  if(!ctx.current()||!isCurrent())return;if(view.series&&series.some(s=>s.id===view.series))openLibrarySeries(view.series);
  filter=['all','book','video','audio'].includes(view.filter)?view.filter:'all';search=typeof view.search==='string'?view.search.slice(0,500):'';refreshCollectionSort();document.querySelector('#search').value=search;collectionLimit=Math.max(100,Math.min(100000,Number(view.limit)||100));collectionLocations.set(collectionKey(),{limit:collectionLimit,y:Math.max(0,Number(view.y)||0),main:Math.max(0,Number(view.main)||0)});renderItems();restoreCollectionLocation();
  if(view.viewer&&!document.querySelector(`.viewer-screen[data-asset-id="${CSS.escape(view.viewer)}"]`)){const item=items.find(item=>item.id===view.viewer);if(item)await openViewer(item,{autoplay:false});}
}
let thumbnailRequest, thumbnailObserver, thumbnailUrls = new Map(), videoPreviews;
let thumbnailLoading=new WeakSet();
let nativeAppActive = true, nativeStateRevision = 0;
if (native) {
  App.addListener('backButton',({canGoBack})=>{
    if(libraryPanels?.isOpen()){libraryPanels.close({focus:true});return;}
    const modal=[...document.querySelectorAll('dialog[open]')].at(-1),viewer=document.querySelector('.viewer-screen:not([style*="display: none"])');
    const action=libraryBackAction({drawer:appDrawer?.isOpen(),modal:Boolean(modal),viewer:Boolean(viewer),series:Boolean((activeSeries||activePlaylist)&&document.querySelector('#items')),collection:Boolean(document.querySelector('#items')),canGoBack});
    if(action==='drawer-close')appDrawer.close();
    else if(action==='modal-close')(modal.requestClose??(()=>modal.close()))();
    else if(action==='viewer-return'){if(viewer.requestReturn)viewer.requestReturn();else viewer.close();}
    else if(action==='series-parent')leaveLibrarySeries();
    else if(action==='drawer-open')appDrawer?.show();
    else if(action==='history')window.history.back();else App.minimizeApp().catch(()=>{});
  }).catch(()=>{});
  App.addListener('appStateChange', ({ isActive }) => {
    nativeStateRevision++;
    nativeAppActive = isActive;
    if(!isActive)appDrawer?.cancelGesture();
    if(isActive)for(const viewer of document.querySelectorAll('.viewer-screen'))viewer.resumeReading?.();
    if (isActive) {appDrawer?.refreshGestures();refreshNativeTransfers().catch(()=>{});syncNativeDownloads().then(()=>{if(offlineLibrary)renderOfflineLibrary();}).catch(()=>{});syncAppearance(document.documentElement.dataset.theme);refreshAppUpdates();refreshNativePlayback().catch(()=>{});synchronizeConnection();}
    analyticsNativeState(isActive);
    progressNativeState(isActive);
    downloadsNativeState(isActive);
    seriesNativeState(isActive);
    videoPreviews?.setPaused('native', !isActive);
  }).then(async () => {
    const revision = nativeStateRevision;
    const { isActive } = await App.getState();
    if (revision !== nativeStateRevision) return;
    nativeAppActive = isActive;
    analyticsNativeState(isActive);
    progressNativeState(isActive);
    downloadsNativeState(isActive);
    seriesNativeState(isActive);
    videoPreviews?.setPaused('native', !isActive);
  }).catch(() => { /* visibility/window lifecycle remains available */ });
}
function clearThumbnails() {
  cardGestures?.dispose();cardGestures=null;
  videoPreviews?.dispose();
  videoPreviews = null;
  thumbnailRequest?.abort();
  thumbnailObserver?.disconnect();
  for (const url of thumbnailUrls.values()) URL.revokeObjectURL(url);
  thumbnailUrls.clear();thumbnailRequest=null;thumbnailObserver=null;thumbnailLoading=new WeakSet();
}
function loadThumbnails() {
  thumbnailRequest ??= new AbortController();
  const signal = thumbnailRequest.signal;
  thumbnailObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      const img = entry.target;
      thumbnailObserver.unobserve(img);
      if(thumbnailLoading.has(img))continue;thumbnailLoading.add(img);
      libraryThumbnail({id:img.dataset.localThumbnail,thumbnailUrl:img.dataset.thumbnail},signal).then(blob => {
        if (signal.aborted || !img.isConnected) return;
        const url = URL.createObjectURL(blob);
        const old=thumbnailUrls.get(img);if(old)URL.revokeObjectURL(old);thumbnailUrls.set(img,url);
        img.onload = () => img.parentElement?.classList.add('cover-loaded');
        img.src = url;
      }).catch(error => {
        if (signal.aborted || !img.isConnected) return;
        const placeholder = img.parentElement.querySelector('.cover-placeholder');
        if (placeholder) { placeholder.textContent = offlineLibrary?'表紙は未保存です':'表紙を読み込めません'; placeholder.title = error.message; }
      }).finally(()=>thumbnailLoading.delete(img));
    }
  }, { rootMargin: '200px' });
  thumbnailObserver.disconnect();
  for(const [img,url]of thumbnailUrls)if(!img.isConnected){URL.revokeObjectURL(url);thumbnailUrls.delete(img);thumbnailObserver.unobserve(img);}
  document.querySelectorAll('[data-thumbnail]').forEach(img => {if(!img.getAttribute('src')&&!thumbnailLoading.has(img))thumbnailObserver.observe(img);});
}
let toastTimer;
function toast(message) {
  const node = document.querySelector('#toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 6000);
}
function report(error) { recordClientError(error);toast(error.message || '操作に失敗しました。'); }
function dialog(title, body, extraClass = '') {
  videoPreviews?.setPaused('dialog', true);
  const node = document.createElement('dialog');
  node.className = `modal ${extraClass}`;
  node.setAttribute('aria-label',title);
  node.innerHTML = `<div class="modal-header"><h2>${esc(title)}</h2><button class="icon-button close-modal" aria-label="閉じる">${icon('close')}</button></div>${body}`;
  document.body.append(node);
  node.requestClose=()=>requestDialogClose(node);
  node.querySelector('.close-modal').onclick = node.requestClose;
  node.addEventListener('cancel',event=>{event.preventDefault();node.requestClose();});
  node.addEventListener('click', e => { if (e.target === node) { const box = node.getBoundingClientRect(); if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) node.requestClose(); } });
  node.addEventListener('close', () => {
    node.remove();
    videoPreviews?.setPaused('dialog', Boolean(document.querySelector('dialog[open]')));
  }, { once: true });
  node.showModal();
  return node;
}

window.addEventListener('hashchange',()=>{
  if(!native&&config.radioStations&&getSession()?.token&&!isOfflineSession()&&document.querySelector('#nav-radio'))
    openStationLink({dialog,api,authenticatedBlob,sessionRevision,beforeListen:pauseNativeForRadio,crossfadeCapable:config.radioCrossfade,volumeScope:getSession()?.user?.id??''});
});

mountErrorDiagnostics({dialog,send:(reports,{id})=>api('/diagnostics/batches',{method:'POST',body:{id,reports}})});

function renderAuth(register = false) {
  playbackHandoff?.dispose();playbackHandoff=null;
  document.querySelector('dialog.radio-dialog[open]')?.close();
  libraryPanels?.dispose();libraryPanels=null;sortScope='';
  clearPlaybackPresentation();
  collectionDrop?.();collectionDrop=null;
  disposeAuthPwa?.();disposeAuthPwa=null;
  appDrawer?.dispose();appDrawer=null;
  libraryPoll?.();libraryPoll=null;pullRefresh?.dispose();pullRefresh=null;librarySnapshot='';
  document.querySelectorAll('.viewer-screen').forEach(node => node.close());
  series=[];activeSeries='';seriesContinuous=true;historyMode=false;historyRows=[];playlists=[];activePlaylist='';playlistDraft=null;catalogBulkController?.abort();
  closeDownloads();
  clearThumbnails();
  root.innerHTML = `<main class="auth-layout"><section class="auth-story"><a class="brand" href="/" aria-label="Mirea ホーム">${brandMarkup()}</a>
    <div class="auth-story-copy"><span class="eyebrow">YOUR SHARED MEDIA LIBRARY</span><h1>見たい。読みたい。<br>そのすべてを、<br><span>ひとつの本棚に。</span></h1><p>お気に入りの動画も、大切な一冊も、好きな音楽も。<br>あなただけの場所に集めて、必要な人と共有しよう。</p></div>
    <div class="auth-art" aria-hidden="true"><div class="art-book">${icon('book')}<span>A space<br>for your stories.</span><small>MIREA / LIBRARY</small></div><div class="art-video">${icon('video')}<div class="art-horizon"></div><small>WATCH. READ. SHARE.</small></div><div class="art-chip">${icon('users')} ひとつの本棚を、一緒に。</div></div>
    <span class="auth-footer">動画と本と音楽の、あなたらしい居場所。</span></section>
    <section class="auth-form-area"><div class="auth-form-wrap"><span class="mobile-brand" role="img" aria-label="Mirea">${brandMarkup()}</span><span class="eyebrow">WELCOME TO MIREA</span><h2>${register ? 'アカウントを作成' : 'おかえりなさい。'}</h2><p class="muted">${register ? 'あなたのライブラリを、ここから始めましょう。' : 'ログインして、あなたの本棚を開きましょう。'}</p>
    <form id="auth-form">${native ? `<label>サーバーURL<input name="server" type="url" placeholder="https://mirea.example.com" value="${esc(getEndpoint())}" required autocomplete="url"><small>利用するMireaサーバーのHTTPS URL</small></label>` : ''}
      ${register ? '<label>表示名<input name="name" autocomplete="name" maxlength="80" required placeholder="例：水蓮 太郎"></label>' : ''}
      <label>メールアドレス<input name="email" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" required></label>
      <label>パスワード<input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" minlength="${register?12:1}" maxlength="128" placeholder="${register?'12文字以上':'パスワード'}" required></label>
      <label class="confirm-row remember-login"><input name="remember" type="checkbox" checked>ログイン状態を保持する（最長30日間）</label><small class="muted">共用端末ではチェックを外してください。パスワードは保存しません。</small>
      <p class="form-error" role="alert" hidden></p><button class="button primary auth-submit" type="submit">${register ? 'アカウントを作成する' : 'ログインする'}${icon('arrow')}</button>
    </form><p class="auth-switch">${register ? 'すでにアカウントをお持ちですか？' : 'はじめてご利用ですか？'} <button class="text-button" id="switch-auth">${register ? 'ログイン' : 'アカウントを作成'}</button></p><a class="auth-apk" href="${esc(currentApkUrl())}" target="_blank" rel="noopener noreferrer">${icon('download')} Android版APKをダウンロード</a><div class="auth-note">${icon('shelf')} 本棚ごとに、共有する相手を選べます。</div></div></section></main>`;
  const switchButton = document.querySelector('#switch-auth');
  switchButton.hidden = !register && !config.allowRegistration;
  switchButton.onclick = () => renderAuth(!register);
  if(!native){const install=document.createElement('div');install.className='auth-pwa';document.querySelector('.auth-form-wrap').append(install);disposeAuthPwa=mountPwaInstall(install,pwa);}
  if (native) {
    const updates = document.createElement('button'); updates.type = 'button'; updates.className = 'text-button'; updates.textContent = 'アプリの更新';
    document.querySelector('.auth-form-wrap').append(updates);
    updates.onclick = () => { try { setEndpoint(document.querySelector('#auth-form').elements.server.value.trim()); appUpdatesEndpointChanged(); openAppUpdates(dialog); } catch (error) { report(error); } };
  }
  document.querySelector('#auth-form').onsubmit = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const errorBox = form.querySelector('.form-error');
    submit.disabled = true;
    errorBox.hidden = true;
    try {
      if (native) { setEndpoint(form.elements.server.value.trim()); appUpdatesEndpointChanged(); }
      const remember=form.elements.remember.checked;
      const body = { email: form.elements.email.value.trim(), password: form.elements.password.value,remember };
      if (register) body.name = form.elements.name.value.trim();
      const saved=await setSession(await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body }),{remember});
      form.reset();
      await loadConfig();
      await startAnalytics();
      renderShell();
      await refresh();
      await restoreLastPlayback();
      if(!saved)toast('ログインは成功しましたが、保持設定を保存できませんでした。この画面を閉じる前に端末の保存設定を確認してください。');
    } catch (error) { errorBox.textContent = error.message; errorBox.hidden = false; }
    finally { submit.disabled = false; }
  };
}

function renderShell() {
  libraryPanels?.dispose();libraryPanels=null;sortScope='';
  collectionDrop?.();collectionDrop=null;
  disposeAuthPwa?.();disposeAuthPwa=null;
  appDrawer?.dispose();appDrawer=null;
  libraryPoll?.();libraryPoll=null;pullRefresh?.dispose();pullRefresh=null;librarySnapshot='';
  clearThumbnails();
  const user = getSession().user;
  root.innerHTML = `<div class="app-layout"><aside class="sidebar" id="library-drawer" aria-label="ライブラリメニュー"><button type="button" class="icon-button drawer-close" aria-label="メニューを閉じる">${icon('close')}</button><a class="brand" href="/" aria-label="Mireaについて">${brandMarkup()}</a>
    <div class="workspace-label">ライブラリ</div><nav aria-label="ライブラリ"><button id="nav-all" class="nav-item">${icon('library')}<span>すべてのコンテンツ</span><span class="nav-count"></span></button><button id="recent-history" class="nav-item">${icon('book')}<span>閲覧履歴</span></button>
    <div class="sidebar-heading"><span>本棚</span><button id="add-shelf" class="icon-button" aria-label="本棚を作成">${icon('plus')}</button></div><div id="shelf-nav"></div></nav>
    <div class="drawer-actions"></div><div class="sidebar-section-label">処理と転送</div><button id="nav-owned-jobs" class="nav-item">${icon('settings')}<span>自分のジョブ</span></button><button id="transfer-center" class="nav-item">${icon('upload')}<span>転送状況</span><span class="transfer-count"></span></button><small class="drawer-status" id="drawer-delivery" role="status"></small>
    <div class="sidebar-section-label">管理と設定</div><button id="nav-settings" class="nav-item settings-nav">${icon('settings')}<span>設定</span></button>
    <div class="profile"><span class="avatar">${esc(user.name.slice(0, 1))}</span><div><strong>${esc(user.name)}</strong><small>${esc(user.email)}</small></div><button id="logout" class="icon-button" aria-label="ログアウト">${icon('logout')}</button></div></aside>
    <div class="drawer-backdrop" hidden></div><main class="main-content"><header class="topbar"><button id="open-drawer" class="icon-button menu-opener" aria-label="ライブラリメニューを開く" aria-controls="library-drawer" aria-expanded="false">${icon('menu')}</button><div class="breadcrumb"><strong id="breadcrumb-title">ライブラリ</strong></div><div class="topbar-actions"><button class="button primary" id="open-upload">${icon('plus')}コンテンツを追加</button><button class="button secondary" id="add-series">${icon('plus')}シリーズを追加</button></div><button id="mobile-settings" class="icon-button mobile-settings" aria-label="設定">${icon('settings')}</button><button id="mobile-logout" class="icon-button mobile-logout" aria-label="ログアウト">${icon('logout')}</button></header>
    <div class="content-wrap"><section id="name-integrity" class="name-integrity" aria-label="データ不整合の通知" role="status" hidden></section>
    <section class="collection"><div class="collection-toolbar"><div class="tabs" role="group" aria-label="種類で絞り込み"><button data-filter="all" class="tab active">すべて <span id="count-all">0</span></button><button data-filter="book" class="tab">${icon('book')}本 <span id="count-book">0</span></button><button data-filter="video" class="tab">${icon('video')}動画 <span id="count-video">0</span></button><button data-filter="audio" class="tab">${icon('audio')}音声 <span id="count-audio">0</span></button></div>
    <div class="collection-tools"><label class="search-field">${icon('search')}<input id="search" type="search" placeholder="タイトルで検索" aria-label="タイトルで検索"></label><label class="sr-only" for="sort">並び順</label><select id="sort" aria-label="並び順"></select><button type="button" class="button secondary library-display-toggle" data-library-panel="library-display-panel" aria-controls="library-display-panel" aria-expanded="false" aria-label="一覧の表示設定">表示</button></div></div>
    <div id="library-display-panel" class="library-popover library-display-panel" role="region" aria-label="一覧の表示設定" hidden><h3>表示設定</h3><div class="collection-view-controls"></div><p>この端末・アカウントの一覧ごとに保存します。</p></div>
    <div class="collection-caption"><div class="collection-heading"><h2 id="collection-title" tabindex="-1">すべてのコンテンツ</h2><span id="result-count"></span></div><div class="collection-caption-actions"><button id="refresh-library" type="button" class="collection-refresh" aria-label="コンテンツ一覧を更新" title="コンテンツ一覧を更新">${icon('refresh')}</button><button type="button" class="button secondary collection-actions-toggle" data-library-panel="library-actions-panel" aria-controls="library-actions-panel" aria-expanded="false">一覧の操作 ${icon('more')}</button></div></div>
    <div id="library-actions-panel" class="library-popover library-actions-panel" role="region" aria-label="一覧の操作" hidden><h3>一覧の操作</h3><p class="collection-action-target"></p><section class="collection-save-actions"><h4>端末に保存</h4><button id="bulk-download" type="button" class="button secondary bulk-download-button" disabled>${icon('download')}<span>一覧を暗号化ダウンロード</span></button></section><section class="collection-organize-actions"><h4>作品を整理</h4><button id="bulk-thumbnail" type="button" class="button secondary" hidden>一覧の表紙を変更</button></section><section class="collection-series-actions"><h4>シリーズの管理</h4></section><section class="collection-analysis-actions"><h4>タグと解析</h4></section><section class="collection-history-actions" hidden><h4>履歴を整理</h4></section></div>
    <p id="offline-library-notice" class="offline-notice" role="status" hidden></p><div id="items" class="item-grid" aria-live="polite"><p class="loading-state">ライブラリを読み込んでいます…</p></div></section>
    <footer class="library-footer"><span class="footer-brand" role="img" aria-label="Mirea">${brandMarkup()}</span><span>あなたの物語が、ここにある。</span></footer></div></main></div>`;
  const versionLabel=document.createElement('small');versionLabel.className='server-version';versionLabel.textContent='サーバー '+(config.version??'—');root.querySelector('.sidebar>.brand').after(versionLabel);
  libraryPanels=mountLibraryPanels({root});
  if(!native&&config.playbackHandoff&&globalThis.isSecureContext&&!isOfflineSession()){
    const scope=sessionRevision(),host=getEndpoint();
    playbackHandoff?.dispose();
    playbackHandoff=createPlaybackHandoff({api,dialog,toast,eligible:()=>Boolean(getSession()?.token)&&!isOfflineSession()&&sessionRevision()===scope&&getEndpoint()===host,
      open:async(payload,queueId,signal)=>{
        const queue=payload.queue.map(row=>row.id);
        const ok=await openViewer(payload.item,{location:{startMs:payload.positionMs},autoplay:false,playlistId:null,
          transferred:{queue,queueId,continuous:payload.continuous,repeat:payload.repeat,rate:payload.rate},canOpen:()=>!signal.aborted});
        const viewer=[...document.querySelectorAll('.viewer-screen')].find(node=>node.dataset.assetId===payload.item.id&&node.open);
        return ok&&!signal.aborted?viewer?.activeMedia?.video:null;
      }});
    playbackHandoff.mount(root.querySelector('.content-wrap'));
  }else{playbackHandoff?.dispose();playbackHandoff=null;}
  const bulkSeries=document.createElement('button');bulkSeries.className='button secondary';bulkSeries.textContent='シリーズを選んで移動・削除';bulkSeries.onclick=()=>openSeriesBulk({dialog,api,esc,shelves,activeShelf:series.find(s=>s.id===activeSeries)?.shelfId??activeShelf,onChanged:refresh,isCurrent:catalogContext().current});bulkSeries.classList.add('bulk-series');root.querySelector('.collection-series-actions').append(bulkSeries);
  const clearHistory=document.createElement('button');clearHistory.id='clear-history';clearHistory.className='button secondary';clearHistory.textContent='閲覧履歴をすべて非表示';clearHistory.onclick=async()=>{if(!confirm('閲覧履歴の表示をすべて消しますか？閲覧記録と続き位置は残り、再度閲覧した作品は履歴に戻ります。'))return;try{await api('/history',{method:'DELETE'});cacheRecentHistory([]);await refresh();}catch(error){report(error);}};root.querySelector('.collection-history-actions').append(clearHistory);
  if(user.defaultCredentialWarning){const warning=document.createElement('button');warning.className='button danger initial-admin-warning';warning.textContent='初期管理者のメールアドレスとパスワードを変更してください';warning.onclick=showSettings;root.querySelector('.content-wrap').prepend(warning);}
  document.querySelector('#add-shelf').onclick = openCreateShelf;
  const playlistNav=document.createElement('button');playlistNav.id='nav-playlists';playlistNav.className='nav-item';playlistNav.innerHTML=icon('library')+'<span>プレイリスト</span>';playlistNav.onclick=()=>openPlaylistView();document.querySelector('#recent-history').after(playlistNav);
  if(!native && (config.radioEnabled||config.radioStations) && !isOfflineSession()){
    const radioNav=document.createElement('button');radioNav.id='nav-radio';radioNav.className='nav-item';
    radioNav.innerHTML=icon('audio')+'<span>ラジオ</span>';
    const radioOptions={dialog,api,authenticatedBlob,sessionRevision,beforeListen:pauseNativeForRadio,crossfadeCapable:config.radioCrossfade,pilotAvailable:config.radioEnabled,fmCapabilities:config.radioFm,dynamicMc:config.radioDynamic,autodj:config.radioAutodj,volumeScope:getSession()?.user?.id??'',
      renderSongCard:(item,selection)=>renderMediaCard(item,{esc,icon,bytes,date,progressLabel,selection}),loadThumbnails,esc};
    radioNav.onclick=()=>{appDrawer?.close();(config.radioStations?openStationDirectory:openRadio)(radioOptions);};
    if(config.radioStations)openStationLink(radioOptions);
    playlistNav.after(radioNav);
  }
  const playlistContext=document.createElement('div');playlistContext.className='playlist-context';playlistContext.hidden=true;document.querySelector('.collection-caption').before(playlistContext);
  document.querySelector('#nav-all').onclick = () => selectShelf(null);
  document.querySelector('#open-upload').onclick = openUpload;
  if(!native)collectionDrop=mountCollectionDrop({root:root.querySelector('.main-content'),onFiles:files=>openUpload(files),allowed:()=>!offlineLibrary&&shelves.some(s=>s.role!=='viewer')});
  document.querySelector('#bulk-download').onclick=()=>openBulkDownload(displayedItems);
  document.querySelector('#bulk-thumbnail').onclick=()=>editThumbnails({items:displayedItems});
  const tagsButton=document.createElement('button');tagsButton.type='button';tagsButton.className='button secondary bulk-ai-tags';tagsButton.textContent='タグをまとめて編集';tagsButton.onclick=()=>openAiTagBulk({items:displayedItems,api,dialog,esc});document.querySelector('.collection-analysis-actions').append(tagsButton);const analyzeButton=document.createElement('button');analyzeButton.type='button';analyzeButton.className='button secondary bulk-ai-analyze';analyzeButton.textContent='一覧の作品を解析';analyzeButton.onclick=()=>openAiBatch({items:displayedItems,api,dialog}).catch(report);tagsButton.after(analyzeButton);
  const analysisStatus=document.createElement('button');analysisStatus.type='button';analysisStatus.className='button secondary bulk-ai-status';analysisStatus.textContent='解析の状況';analysisStatus.onclick=()=>openAiJobs({api,dialog,shelfId:activeShelf||undefined});analyzeButton.after(analysisStatus);
  document.querySelector('#nav-owned-jobs').onclick=()=>openOwnedJobs({api,dialog,esc,bytes});
  document.querySelector('#nav-settings').onclick = document.querySelector('#mobile-settings').onclick = showSettings;
  const seriesContext=document.createElement('div');seriesContext.className='series-context';seriesContext.hidden=true;document.querySelector('.collection-caption').before(seriesContext);
  document.querySelector('#add-series').onclick=()=>manageSeries(true);
  document.querySelector('#recent-history').onclick=openRecentHistory;
  document.querySelector('#transfer-center').onclick=()=>{const ctx=catalogContext();return openTransferCenter({dialog,esc,onDownloads:openDownloadManager,onUploads:offlineLibrary?null:openUploadJobs,onDestination:openTransferDestination,api,isCurrent:ctx.current});};
  updateTransferCount();
  const adminAnchor=document.querySelector('#nav-settings'),actor=getSession();
  if(!isOfflineSession())api('/admin/access',{signal:AbortSignal.timeout(2500)}).then(access=>{
    if(!access.isServerAdmin||!adminAnchor.isConnected||getSession()!==actor)return;
    const button=document.createElement('button');button.id='nav-admin';button.className='nav-item';button.innerHTML=icon('settings')+'<span>サーバー管理</span>';button.onclick=showAdmin;adminAnchor.before(button);
  }).catch(()=>{});
  const logout = async () => {
    try { clearThumbnails(); document.querySelectorAll('dialog,.viewer-screen').forEach(node=>node.close()); await Promise.all([flushAnalytics(),flushProgress()]); await stopAnalytics(); await api('/auth/logout', { method: 'POST' }).catch(error=>{if(error.status)throw error;}); await setSession(null); loadGeneration++; shelves = []; items = []; activeShelf = null; renderAuth(); }
    catch (error) { report(error); }
  };
  document.querySelector('#logout').onclick = logout;
  document.querySelector('#mobile-logout').onclick = logout;
  aiLibrary?.dispose();aiLibrary=mountAiLibrary({root,api,dialog,esc,getScope:()=>({...activeShelf?{shelfId:activeShelf}:{},...activeSeries&&activeSeries!=='ungrouped'?{seriesId:activeSeries}:{},...activePlaylist&&activePlaylist!=='index'?{playlistId:activePlaylist}:{},...filter!=='all'?{kind:filter}:{}}),getItems:()=>items,openAsset:(item,location)=>openViewer(item,{location}).catch(report),openDetails:openAiDetails,report});
  document.querySelector('#search').oninput = e => { search = e.target.value; renderItems(true); };
  document.querySelector('#sort').innerHTML=SORTS.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
  document.querySelector('#sort').onchange = e => { sort = sortPreferences.save(e.target.value); renderItems(true); };
  document.querySelectorAll('[data-filter]').forEach(button => { button.onclick = () => { filter = button.dataset.filter; renderItems(true); }; });
  collectionView=mountCollectionView({container:root.querySelector('.collection-view-controls'),grid:root.querySelector('#items'),context:()=>`${getEndpoint()||location.origin}|${getSession()?.user.id}|${activeShelf??'all'}|${activeSeries||''}|${activePlaylist||''}`});
  appDrawer=mountLibraryDrawer({layout:root.querySelector('.app-layout'),panel:root.querySelector('.sidebar'),main:root.querySelector('.main-content'),opener:root.querySelector('#open-drawer'),closer:root.querySelector('.drawer-close'),backdrop:root.querySelector('.drawer-backdrop'),actions:[root.querySelector('#open-upload'),root.querySelector('#add-series')],actionHome:root.querySelector('.topbar-actions'),native,onGestureAvailability:syncDrawerGesture});
  pullRefresh=mountLibraryRefresh({main:root.querySelector('.main-content'),button:root.querySelector('#refresh-library'),onRefresh:refreshManually,
    blocked:()=>refreshBusy||!getSession()||appDrawer?.isOpen()||Boolean(document.querySelector('dialog[open],.viewer-screen:not([style*="display: none"])'))});
  libraryPoll=pollLibrary(()=>refresh({background:true}),{allowed:()=>!document.hidden&&!refreshBusy&&!pullRefresh?.active&&Boolean(getSession())&&!isOfflineSession()});
}

function showSettings() {
  const actor=getSession(),server=getEndpoint(),revision=sessionRevision();
  const current=()=>sessionRevision()===revision&&getSession()?.user.id===actor?.user.id&&getSession()?.token===actor?.token&&getEndpoint()===server;
  openSettings({offlineUser:offlineLibrary?actor?.user:null,isCurrent:current,manageDiagnostics:()=>openErrorDiagnostics(dialog), dialog, api, esc, theme, flush:flushAnalytics, apkUrl: currentApkUrl(), version: config.version || '0.4.4-beta', manageShelf: id => openMembers(id), manageDownloads:openDownloadManager,manageCatalog:container=>{container.innerHTML='<button id="download-catalog" class="button secondary"><span>全アセットの一覧・表紙を保存</span></button><p id="catalog-download-status" role="status"></p>';const button=container.querySelector('button');button.disabled=offlineLibrary;button.onclick=downloadAllMetadata;}, mountUpdates: native ? mountAppUpdates : null, mountPwa:native?null:container=>mountPwaInstall(container,pwa),
    onUpdated: async result => { if(!current())return;closeDownloads();await setSession(result);await stopAnalytics().catch(()=>{});if(getSession()!==result || getEndpoint()!==server)return;await startAnalytics();if(getSession()!==result || getEndpoint()!==server)return;renderShell();await refresh();toast('アカウント情報を更新しました。他の端末では再ログインが必要です。'); },
    onDeleted: async () => { if(!current())return;const results=await Promise.allSettled([clearAccountDownloads(),clearAccountAnalytics(),clearAccountProgress()]);if(!current())return;const cacheError=results.some(r=>r.status==='rejected');clearThumbnails();setSession(null);loadGeneration++;shelves=[];items=[];activeShelf=null;renderAuth();toast(cacheError?'アカウントを削除しました。端末内データを消去できませんでした。ブラウザーのサイトデータを削除してください。':'アカウントと個人の記録、この端末のダウンロードを削除しました。'); }
  });
}

function showAdmin(){openAdmin({dialog,api,esc,bytes,onStatistics:()=>openAnalytics({dialog,api,flush:flushAnalytics,esc,global:true}),onReset:async()=>{activeShelf=null;activeSeries='';historyMode=false;seriesReturnView=null;await refresh();}}).catch(report);}
function openShelfMenu(id){
  const shelf=shelves.find(s=>s.id===id);if(!shelf)return;
  const actor=getSession(),server=getEndpoint();
  showShelfMenu({shelf,dialog,api,esc,isCurrent:()=>getSession()===actor&&getEndpoint()===server,share:openMembers,analysis:shelfId=>openShelfAi({shelfId,api,dialog,esc}).catch(report),
    statistics:shelfId=>openAnalytics({dialog,api,flush:flushAnalytics,esc,shelfId}),
    renameDone:async()=>{await refresh();toast('本棚の設定を変更しました。');},
    deleteDone:async(shelfId,result)=>{if(activeShelf===shelfId)activeShelf=null;await refresh();toast(result.cleanupPending?'本棚を削除しました。一部の残存ファイルは管理者のファイル整理で確認してください。':'本棚と中のアセットを削除しました。');}
  });
}
async function openRecentHistory(){
  rememberCollectionLocation();
  const finishNavigation=libraryHistory.begin();
  activePlaylist='';playlistDraft=null;
  historyMode=true;historyRows=[];activeShelf=null;activeSeries='';seriesReturnView=null;filter='all';search='';document.querySelector('#search').value='';
  if(offlineLibrary){applyOfflineShelf();historyRows=await loadRecentHistory();renderNav();renderItems(true);}else{await flushAnalytics().catch(()=>{});await refresh();}document.querySelector('.collection')?.scrollIntoView({block:'start'});finishNavigation();
}
function editThumbnails(options={}){
  const actor=getSession(),endpoint=getEndpoint();return openThumbnailEditor({dialog,api,esc,...options,isCurrent:()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint,onChanged:async()=>{await refresh();syncDownloads({items,force:true,refreshCovers:true}).catch(()=>{});},toast});
}

function showNameIntegrity(catalog,offline){renderNameIntegrity(document.querySelector('#name-integrity'),catalog,{esc,offline,openAsset:openAssetDetails,openSeries:(id,shelfId)=>openSeriesManager({dialog,api,esc,shelves:catalog.shelves,initialShelfId:shelfId,initialSeriesId:id,onChanged:refresh,isCurrent:catalogContext().current})});}
async function refresh({background=false,signal}={}) {
  const generation = ++loadGeneration;
  const node = document.querySelector('#items');
  if (!node) return {status:'cancelled'};
  const ctx=catalogContext();catalogRequest?.abort();const controller=catalogRequest=new AbortController();signal=AbortSignal.any([controller.signal,signal??AbortSignal.timeout(120000)]);const contextWatch=setInterval(()=>{if(!ctx.current())controller.abort();},500);
  refreshBusy=true;
  if(!background&&!node.children.length)node.innerHTML = '<p class="loading-state">ライブラリを読み込んでいます…</p>';
  try {
    const [snapshotResult,history] = await Promise.all([catalogClient.fetch({signal,current:ctx.current,userId:ctx.userId}),historyMode?api('/history',{signal}):null]),response=snapshotResult.catalog;
    if (generation !== loadGeneration||!ctx.current()) return {status:'cancelled'};
    showNameIntegrity(response,false);
    offlineLibrary=false;offlineLibraryData=null;shelves = response.shelves;
    if(activeShelf)await requirePrivateShelf(shelves.find(s=>s.id===activeShelf));
    if(generation!==loadGeneration)return {status:'cancelled'};
    if (activeShelf && !shelves.some(s => s.id === activeShelf)) activeShelf = null;
    if(!catalogBulkBusy)rememberCatalog(response,generation);
    // serverTime renews the metadata lease but must not redraw the library every minute.
    const snapshot=JSON.stringify([activeShelf,response.etag??[response.shelves,response.items,response.series,response.playlists],history?.items]);
    if(history){historyRows=history.items.filter(item=>!response.shelves.find(s=>s.id===item.shelfId)?.private);cacheRecentHistory(historyRows);}

    const unchanged=background&&snapshot===librarySnapshot;
    librarySnapshot=snapshot;
    items=response.items.filter(item=>activeShelf?item.shelfId===activeShelf:!shelves.find(s=>s.id===item.shelfId)?.private).map(item=>({...item,progress:cachedProgress(item)}));
    // Even a 304 must replace transient offline availability before click
    // handlers resolve their item. Keep the unchanged DOM and its focus intact.
    if(unchanged){patchAvailability();return {status:'updated'};}
    series=response.series.filter(row=>activeShelf?row.shelfId===activeShelf:!shelves.find(s=>s.id===row.shelfId)?.private);
    playlists=response.playlists??[];
    if(activePlaylist&&activePlaylist!=='index'&&!playlists.some(p=>p.id===activePlaylist)){activePlaylist='index';playlistDraft=null;}
    if(activeSeries && activeSeries!=='ungrouped' && !series.some(s=>s.id===activeSeries)){activeSeries='';seriesReturnView=null;}
    renderNav();
    renderItems(!background);
    void libraryHistory.ready();
    rememberOfflineConfig(config);
    return {status:'updated'};
  } catch (error) {
    if (generation !== loadGeneration || !ctx.current()) return {status:'cancelled'};
    if(background){if(!error.status&&!offlineLibrary)await renderOfflineLibrary({generation});return {status:offlineLibrary?'offline':'failed'};}
    if(!error.status||error.status>=500){if(await renderOfflineLibrary({generation}))return {status:'offline'};}
    node.innerHTML = `<div class="empty-state"><h3>ライブラリを読み込めませんでした</h3><p>${esc(error.message)}</p><button class="button secondary" id="retry-library">もう一度読み込む</button></div>`;
    node.querySelector('button').onclick = refresh;
    return {status:'failed'};
  }finally{clearInterval(contextWatch);if(catalogRequest===controller)catalogRequest=null;if(generation===loadGeneration)refreshBusy=false;}
}
async function refreshManually(){
  const revision=sessionRevision(),server=getEndpoint();
  const current=()=>getSession()&&revision===sessionRevision()&&server===getEndpoint();
  if(refreshBusy||!current())return {status:'cancelled'};
  const budget=connectionBudget({ms:2500});
  try{
    if(isOfflineSession()&&!await reconnectSession({signal:budget.signal}))return {status:'offline'};
    if(!current())return {status:'cancelled'};
    const result=await refresh({background:true});
    if(!current())return {status:'cancelled'};
    if(result?.status==='updated')synchronizeConnection({refreshLibrary:false});
    return result;
  }catch(error){return {status:current()&&!error.status?'offline':'failed'};}
  finally{budget.dispose();}
}
async function selectShelf(id) {
  try{await requirePrivateShelf(shelves.find(s=>s.id===id),{force:true});}catch(error){toast(error.message);return;}
  rememberCollectionLocation();
  const finishNavigation=libraryHistory.begin();
  historyMode=false;historyRows=[];
  activePlaylist='';playlistDraft=null;
  activeShelf = id;
  activeSeries='';seriesReturnView=null;
  search = '';
  document.querySelector('#search').value = '';
  if(offlineLibrary&&offlineLibraryData){applyOfflineShelf();renderNav();renderItems(true);}else await refresh();restoreCollectionLocation();finishNavigation();
}
async function openPlaylistView(id='index'){
  rememberCollectionLocation();
  const finishNavigation=libraryHistory.begin();
  activePlaylist=id;playlistDraft=null;activeShelf=null;activeSeries='';seriesReturnView=null;historyMode=false;historyRows=[];filter='all';search='';document.querySelector('#search').value='';
  if(offlineLibrary){applyOfflineShelf();renderNav();renderItems(true);}else await refresh();finishNavigation();
}
function renderPlaylistContext(){
  const container=document.querySelector('.playlist-context');container.hidden=!activePlaylist;if(!activePlaylist){container.replaceChildren();return;}
  const p=playlists.find(p=>p.id===activePlaylist),key=JSON.stringify([activePlaylist,p?.revision,p?.title,p?.assetIds,offlineLibrary]);
  if(container.contextKey===key&&container.contextDraft===playlistDraft)return;container.contextKey=key;container.contextDraft=playlistDraft;
  container.innerHTML=`<div class="playlist-header"><button class="button secondary playlist-back">← ${p?'リスト一覧へ':'コンテンツ一覧へ'}</button><h2>${p?esc(p.title):'プレイリスト'}</h2>${offlineLibrary?'':`<button class="button secondary playlist-edit">${p?'リストを編集':'リストを作成'}</button>`}</div><p class="muted">自分専用 · 本棚をまたいで好きな作品をまとめられます。</p><div class="playlist-editor-host"></div>`;
  container.querySelector('.playlist-back').onclick=()=>p?openPlaylistView():selectShelf(null);
  if(p){const members=p.assetIds.map(id=>items.find(item=>item.id===id)).filter(Boolean),kinds=new Set(members.map(playlistKind));if(kinds.size===1&&['video','audio'].includes([...kinds][0])){const play=document.createElement('button');play.className='button primary playlist-play';play.type='button';play.textContent='▶ リストを連続再生';play.disabled=!members.some(item=>!item.offlineUnavailable);play.onclick=()=>{const first=playlists.find(row=>row.id===p.id)?.assetIds.map(id=>items.find(item=>item.id===id)).find(item=>item&&!item.offlineUnavailable);if(first){seriesContinuous=true;openViewer(first,{startAtBeginning:true,autoplay:true,playlistId:p.id});}};container.querySelector('.playlist-header').append(play);}else if(kinds.size>1){const warning=document.createElement('p');warning.className='permission-note';warning.textContent='種類の異なる作品が含まれています。編集から種類ごとに分けて保存してください。元の作品や並びは自動変更しません。';container.prepend(warning);}}
  const edit=container.querySelector('.playlist-edit');if(edit)edit.onclick=()=>{playlistDraft=p?{id:p.id,revision:p.revision,title:p.title,assetIds:[...p.assetIds]}:{title:'',assetIds:[]};renderPlaylistContext();};
  if(playlistDraft&&!offlineLibrary){
    const ctx=catalogContext(),draft=playlistDraft,view=activePlaylist;
    mountPlaylistEditor({container:container.querySelector('.playlist-editor-host'),playlist:p,draft,items,api,esc,current:()=>ctx.current()&&playlistDraft===draft&&activePlaylist===view,onCancel:()=>{playlistDraft=null;renderPlaylistContext();},onChanged:async result=>{playlistDraft=null;activePlaylist=result?.id??'index';await refresh();}});
  }
}
async function downloadAllMetadata(){
  if(catalogBulkBusy){catalogBulkController?.abort();return;}
  if(offlineLibrary)return;
  const ctx=catalogContext(),controller=catalogBulkController=new AbortController(),button=document.querySelector('#download-catalog'),status=document.querySelector('#catalog-download-status');
  const contextWatch=setInterval(()=>{if(!ctx.current())controller.abort();},500);
  const current=()=>ctx.current()&&!controller.signal.aborted&&!isOfflineSession();
  catalogBulkBusy=true;button.querySelector('span').textContent='一覧・表紙の保存を停止';status.textContent='閲覧できる全アセットの情報を取得しています…';
  try{
    const transfer=trackTransfer({direction:'download',title:'全アセットのメタデータ＋サムネイル',cancel:()=>controller.abort(),notifications:!native,work:async update=>{
      const response=await api('/library/catalog',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});
      if(!current())throw new DOMException('保存を停止しました。','AbortError');
      await rememberOfflineConfig(config);const cache=await offlineCatalog(),catalog=await cache.save(ctx.partition,response,ctx.userId,{current});
      if(!catalog||!current())throw new DOMException('保存を停止しました。','AbortError');
      const result=await cache.syncCovers(ctx.partition,catalog,(item,signal)=>authenticatedBlob(item.thumbnailUrl,AbortSignal.any([signal,controller.signal])),{current,force:true,onProgress:value=>{
        const message=`サムネイル ${value.done} / ${value.total}件 · 失敗 ${value.failed}件`;update({percent:value.total?value.done/value.total*100:100,message});if(status.isConnected&&ctx.current())status.textContent=message;
      }});
      if(result.cancelled||!current())throw new DOMException('保存を停止しました。','AbortError');
      if(result.failed)throw Error(`一覧情報は保存済みです。サムネイル${result.failed}件を取得できませんでした。接続・空き容量を確認して再実行してください。`);
      return {count:catalog.items.length};
    }});
    const result=await transfer.promise;if(status.isConnected&&ctx.current())status.textContent=`全${result.count}アセットのメタデータとサムネイルを保存しました。本体は含みません。最終接続から7日間オフラインで一覧を表示できます。`;
  }catch(error){if(status.isConnected&&ctx.current())status.textContent=error.name==='AbortError'?'保存を停止しました。取得済みの情報は残ります。':error.message;}
    finally{clearInterval(contextWatch);catalogBulkBusy=false;if(catalogBulkController===controller)catalogBulkController=null;if(button.isConnected)button.querySelector('span').textContent='全アセットの一覧・表紙を保存';}
}
function renderNav() {
  const current = shelves.find(s => s.id === activeShelf);
  document.querySelector('#nav-all').classList.toggle('active', !current&&!historyMode&&!activePlaylist);
  document.querySelector('#nav-playlists').classList.toggle('active',Boolean(activePlaylist));
  document.querySelector('#recent-history').classList.toggle('active',historyMode);
  document.querySelector('.nav-count').textContent = offlineLibrary?(offlineLibraryData?.items.length??items.length):shelves.reduce((n, s) => n + (s.private?0:s.itemCount), 0);
  document.querySelector('#shelf-nav').innerHTML = shelves.length ? shelves.map((s, index) => `<div class="shelf-nav-row"><button class="nav-item shelf-nav ${s.id === activeShelf ? 'active' : ''}" data-shelf="${esc(s.id)}"><span class="shelf-dot color-${index % 4}"></span><span>${esc(s.name)}</span>${s.memberCount > 1 ? icon('users', 'shared-icon') : ''}<span class="nav-count">${s.itemCount}</span></button><button class="icon-button shelf-menu-toggle" data-shelf-menu="${esc(s.id)}" aria-label="${esc(s.name)}の本棚メニュー">⋯</button></div>`).join('') : '<p class="sidebar-empty">本棚を作成して<br>コレクションを始めましょう。</p>';
  document.querySelectorAll('[data-shelf]').forEach(button => { button.onclick = () => selectShelf(button.dataset.shelf); });
  document.querySelectorAll('[data-shelf-menu]').forEach(button=>button.onclick=()=>openShelfMenu(button.dataset.shelfMenu));
  document.querySelector('#breadcrumb-title').textContent = current?.name ?? 'ライブラリ';

  document.querySelector('#add-series').hidden=Boolean(current?current.role==='viewer':!shelves.some(s=>s.role!=='viewer'));
  document.querySelector('#add-shelf').hidden=false;document.querySelector('#recent-history').disabled=false;
  document.querySelector('#open-upload').hidden = Boolean(current && current.role === 'viewer');
  document.querySelector('#download-catalog')?.toggleAttribute('disabled',offlineLibrary);
  document.querySelector('#offline-library-notice')?.remove();
}
function renderItems(animate=false) {
  const node = document.querySelector('#items');
  if (!node) return;
  refreshCollectionSort();
  aiLibrary?.contextChanged();const tagBulk=document.querySelector('.bulk-ai-tags');if(tagBulk)tagBulk.disabled=offlineLibrary;const analyzeBulk=document.querySelector('.bulk-ai-analyze');if(analyzeBulk)analyzeBulk.disabled=offlineLibrary;
  collectionView?.refreshContext();const scope=collectionKey();if(scope!==collectionScope){libraryPanels?.close();collectionScope=scope;collectionLimit=collectionLocations.get(scope)?.limit??100;}
  document.querySelector('.collection-history-actions').hidden=!historyMode;
  document.querySelector('.collection-organize-actions').hidden=historyMode||activePlaylist==='index';
  document.querySelector('.collection-series-actions').hidden=historyMode||Boolean(activePlaylist)||!series.some(s=>s.role!=='viewer');
  document.querySelector('.collection-analysis-actions').hidden=activePlaylist==='index';
  document.querySelector('.collection-save-actions').hidden=activePlaylist==='index';
  document.querySelector('#clear-history').disabled=offlineLibrary;
  const selectedPlaylist=playlists.find(p=>p.id===activePlaylist),playlistPositions=new Map(selectedPlaylist?.assetIds.map((id,index)=>[id,index+1])??[]);
  const source=historyMode?historyRows:selectedPlaylist?items.filter(i=>playlistPositions.has(i.id)).map(i=>({...i,position:playlistPositions.get(i.id)})):items;
  renderPlaylistContext();
  libraryHistory.update();
  cardGestures?.dispose();videoPreviews?.dispose();videoPreviews=null;node.dataset.animate=String(animate);
  const scopedSource=source.filter(item=>!activeSeries||(activeSeries==='ungrouped'?!item.series:isInSeries(series,item.series?.id,activeSeries)));
  const bookCount = scopedSource.filter(i => !isTimedKind(i.kind)).length;
  const videoCount = scopedSource.filter(i => i.kind === 'video').length;
  const audioCount = scopedSource.filter(i => i.kind === 'audio').length;
  document.querySelector('#count-all').textContent = scopedSource.length;
  document.querySelector('#count-book').textContent = bookCount;
  document.querySelector('#count-video').textContent = videoCount;
  document.querySelector('#count-audio').textContent = audioCount;
  document.querySelectorAll('[data-filter]').forEach(button => { button.classList.toggle('active', button.dataset.filter === filter); button.setAttribute('aria-pressed', button.dataset.filter === filter); });
  const selectedSeries=!historyMode&&series.find(s=>s.id===activeSeries);
  const context=document.querySelector('.series-context');context.hidden=!selectedSeries;
  context.classList.add('series-folder-header');
  document.querySelector('.collection').classList.toggle('in-series',Boolean(selectedSeries));
  const parentName=historyMode?'閲覧履歴':activePlaylist?selectedPlaylist?'プレイリスト / '+selectedPlaylist.title:'プレイリスト':shelves.find(s=>s.id===activeShelf)?.name??'ライブラリ';
  document.querySelector('#breadcrumb-title').textContent=selectedSeries?parentName+' / '+seriesPath(series,activeSeries).map(s=>s.title).join(' / '):parentName;
  const contextMarkup=selectedSeries?`<button class="button secondary clear-series" aria-label="コンテンツ一覧へ戻る">← <span>${selectedSeries.parentId?'親シリーズへ':'一覧へ戻る'}</span></button><div class="series-folder-name"><small>シリーズ · ${source.filter(i=>isInSeries(series,i.series?.id,activeSeries)).length}作品${selectedSeries.childCount?' · 子シリーズ '+selectedSeries.childCount:''}</small><h2 tabindex="-1">${esc(selectedSeries.title)}</h2></div>${selectedSeries.role!=='viewer'?'<button type="button" class="button secondary series-actions-toggle" data-library-panel="library-series-panel" aria-controls="library-series-panel" aria-expanded="false">シリーズの操作 ⋯</button><div id="library-series-panel" class="library-popover library-series-panel" role="region" aria-label="シリーズの操作" hidden><h3>シリーズの操作</h3><button class="button secondary edit-series">シリーズを編集</button><button class="button secondary series-thumbnail">シリーズの表紙を変更</button></div>':''}`:'';
  if(context.rendered!==contextMarkup){libraryPanels?.closeWithin(context);context.innerHTML=contextMarkup;context.rendered=contextMarkup;}
  if(selectedSeries){if(context.querySelector('.series-thumbnail'))context.querySelector('.series-thumbnail').onclick=()=>editThumbnails({seriesId:selectedSeries.id,seriesTitle:selectedSeries.title});context.querySelector('.clear-series').onclick=leaveLibrarySeries;if(context.querySelector('.edit-series'))context.querySelector('.edit-series').onclick=()=>manageSeries();}
  const sortSelect=document.querySelector('#sort');sortSelect.disabled=historyMode;
  const orderOption=sortSelect.querySelector('[value="series"]');if(orderOption)orderOption.disabled=!selectedSeries&&!selectedPlaylist;
  if(sort==='series'&&!selectedSeries&&!selectedPlaylist)sort='recent';
  if(!sortSelect.querySelector('[value="series"]'))sortSelect.insertAdjacentHTML('beforeend','<option value="series" disabled>シリーズの設定順</option>');
  if(!sortSelect.querySelector('[value="history"]'))sortSelect.insertAdjacentHTML('beforeend','<option value="history" disabled>最後に閲覧した順</option>');
  sortSelect.value=historyMode?'history':sort;
  const selected = scopedSource.filter(item => (filter === 'all' || (filter === 'book' ? !isTimedKind(item.kind) : filter === item.kind)) && `${item.title} ${seriesPath(series,item.series?.id).map(s=>s.title).join(' / ')||item.series?.title||''} ${item.series?.label??''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).sort((a, b) => historyMode?b.lastSeenAt-a.lastSeenAt||a.id.localeCompare(b.id):compareCollection(a,b,sort));
  document.querySelector('#collection-title').textContent = filter === 'book' ? '本（PDF・EPUB・画像）' : filter === 'audio' ? '音声・音楽' : filter === 'video' ? '動画' : 'すべてのコンテンツ';
  if(selectedSeries)document.querySelector('#collection-title').textContent='収録コンテンツ';
  if(historyMode)document.querySelector('#collection-title').textContent='閲覧履歴';
  if(activePlaylist)document.querySelector('#collection-title').textContent=selectedPlaylist?'リスト内のコンテンツ':'プレイリスト';
  const entries=activePlaylist==='index'?playlistEntries(playlists,items,{search,sort,compare:compareCollection}):collectionEntries(selected,series,{group:!historyMode&&!activePlaylist&&activeSeries!=='ungrouped',parentId:selectedSeries?.id??null,allItems:source,filter,search,sort});
  let more=document.querySelector('#collection-more');if(!more){more=document.createElement('button');more.id='collection-more';more.type='button';more.className='button secondary collection-more';node.after(more);}more.hidden=entries.length<=collectionLimit;more.textContent=`次の100件を表示（${Math.min(collectionLimit,entries.length)} / ${entries.length}件）`;more.onclick=()=>{collectionLimit+=100;renderItems();};
  displayedItems=selected;
  if(activePlaylist==='index')displayedItems=[];
  document.querySelector('.collection-actions-toggle').hidden=activePlaylist==='index';
  document.querySelector('.collection-action-target').textContent=activePlaylist==='index'?'プレイリストを開くと、リスト内の作品をまとめて操作できます。':`現在の一覧に含まれる ${displayedItems.length} 作品が対象です。`;
  document.querySelector('.bulk-series').hidden=!series.some(s=>s.role!=='viewer');
  analyzeBulk&&(analyzeBulk.disabled=offlineLibrary||!displayedItems.some(i=>!i.pending));
  tagBulk&&(tagBulk.disabled=offlineLibrary||!displayedItems.some(i=>!i.pending));
  document.querySelector('.bulk-ai-status').disabled=offlineLibrary;
  document.querySelector('#bulk-thumbnail').hidden=activePlaylist==='index'||!selected.some(i=>!i.pending&&['owner','editor'].includes(i.role));
  document.querySelector('#bulk-download').disabled=offlineLibrary||!displayedItems.some(item=>!item.pending);
  document.querySelector('#result-count').textContent = activePlaylist==='index'?`${entries.length} 件のプレイリスト`:entries.some(entry=>entry.type==='series')?`${entries.length} 件の表示 · ${selected.length} アセット`:`${selected.length} 件のコンテンツ`;
  if (!entries.length) {
    if(activePlaylist){node.innerHTML=`<div class="empty-state"><h3>${activePlaylist==='index'?'プレイリストはまだありません':'リストに表示できる作品がありません'}</h3><p>${offlineLibrary?'オンラインで編集できます。':activePlaylist==='index'?'上の「リストを作成」から好きな作品をまとめましょう。':'「リストを編集」から作品を追加するか、検索・種類を変えてください。'}</p></div>`;return;}
    const hasFilter = Boolean(search || filter !== 'all');
    node.innerHTML = `<div class="empty-state"><div class="empty-icon">${icon(hasFilter ? 'search' : 'library')}</div><span class="eyebrow">${hasFilter ? 'FIND YOUR NEXT STORY' : 'MAKE YOURSELF AT HOME'}</span><h3>${hasFilter ? '該当するコンテンツがありません' : shelves.length ? historyMode?'閲覧履歴はまだありません':'最初の一冊、最初の一本を。' : 'あなたの本棚を、つくろう。'}</h3><p>${hasFilter ? '検索キーワードや種類を変えてみてください。' : shelves.length ? 'メニューの「コンテンツを追加」から、本・動画・音声を追加できます。' : '本棚を作って本・動画・音声を追加すると、ここに並びます。'}</p>${hasFilter ? '<button class="button secondary" id="empty-action">絞り込みを解除</button>' : !offlineLibrary&&!shelves.length ? `<button class="button primary" id="empty-action">${icon('plus')}本棚を作成</button>` : ''}</div>`;
    const action = node.querySelector('#empty-action');
    if (action) action.onclick = hasFilter ? () => { search = ''; filter = 'all'; document.querySelector('#search').value = ''; renderItems(); } : openCreateShelf;
    return;
  }
  patchCollection(node,entries.slice(0,collectionLimit).map(entry => {
    if(entry.type==='playlist')return `<article class="media-card playlist-card"><button class="card-open" data-open-playlist="${entry.id}" aria-label="プレイリスト「${esc(entry.title)}」を開く"><div class="card-art actual-cover">${entry.cover?`<img data-local-thumbnail="${entry.cover.id}" data-thumbnail="${esc(entry.cover.thumbnailUrl)}" alt="${esc(entry.title)}の表紙">`:''}<span class="cover-placeholder">${icon('library')}<span>${entry.cover?'表紙を読み込んでいます…':'作品はまだありません'}</span></span><span class="media-type">PLAYLIST</span></div><div class="card-content"><span class="card-shelf">自分専用のリスト</span><h3>${esc(entry.title)}</h3><div class="card-meta"><span>${entry.assetCount}作品</span><span>${date(entry.updatedAt)}</span></div></div></button></article>`;
    if(entry.type==='series'){
      const cover=entry.cover,count=entry.matchedCount===entry.assetCount?`${entry.assetCount}作品`:`${entry.matchedCount} / ${entry.assetCount}作品が一致`;
      return `<article class="media-card series-card"><button class="card-open" data-open-series="${esc(entry.id)}" aria-label="シリーズ「${esc(entry.title)}」を開く"><div class="card-art actual-cover series-cover">${cover?`<img data-local-thumbnail="${cover.id}" data-thumbnail="${esc(cover.thumbnailUrl)}" alt="${esc(entry.title)}の表紙">`:''}<span class="cover-placeholder">${icon('library')}<span>${cover?'表紙を読み込んでいます…':'まだ作品がありません'}</span></span><span class="media-type">SERIES</span><span class="series-count">${entry.assetCount}作品</span></div><div class="card-content"><span class="card-shelf">${icon('shelf')}${esc(entry.shelfName)}</span><h3>${esc(entry.title)}</h3><div class="card-meta"><span>${count}</span><span>${entry.childCount?`子シリーズ ${entry.childCount}`:'シリーズ'}</span></div><div class="card-progress">${entry.assetCount?`閲覧済み ${entry.completed} / ${entry.assetCount}作品`:entry.role==='viewer'?'作品はまだありません':'開いて作品を追加できます'}</div></div></button></article>`;
    }
    const item=entry.item;
    if(item.pending)return `<article class="media-card pending-card" data-asset-id="${item.id}" aria-disabled="true"><div class="card-art pending-art">${icon(item.kind==='video'?'video':item.kind==='audio'?'audio':'book')}<span>${item.state==='uploading'?'アップロード中':esc(processingLabel(item.processing))}</span></div><div class="card-content"><span class="card-shelf">${esc(item.shelfName)}</span><h3>${esc(item.title)}</h3><p class="muted">処理が完了すると開けます</p><progress max="100" value="${Math.max(0,Math.min(100,Number(item.processing?.percent)||0))}" aria-label="後処理の進捗"></progress></div></article>`;
    return renderMediaCard(item,{esc,icon,bytes,date,progressLabel,native,
      allowPreview:item.kind==='video'&&(!shelves.find(s=>s.id===item.shelfId)?.private||activeShelf===item.shelfId),seenAt:historyMode?item.lastSeenAt:undefined});
  }).join(''));
  node.querySelectorAll('[data-open]').forEach(button => { button.onclick = () => openViewer((historyMode?historyRows:items).find(i => i.id === button.dataset.open)); });
  node.querySelectorAll('[data-open-series]').forEach(button=>button.onclick=()=>openLibrarySeries(button.dataset.openSeries));
  node.querySelectorAll('[data-open-playlist]').forEach(button=>button.onclick=()=>openPlaylistView(button.dataset.openPlaylist));
  cardGestures=mountAssetHold(node,(id,position)=>openAssetActions((historyMode?historyRows:items).find(item=>item.id===id),position));
  node.querySelectorAll('.media-card:not(.series-card)').forEach(card=>{
    if(card.classList.contains('pending-card'))return;
    const button=card.querySelector('[data-open]');if(!button)return;
    const id=button.dataset.open;
    const item=source.find(item=>item.id===id);
    card.querySelector('.card-series')?.remove();if(item.series){const badge=document.createElement('span');badge.className='card-series';badge.textContent=`${item.series.title} · ${item.series.label||`${item.series.position}番目`}`;badge.setAttribute('aria-label',`シリーズ内 ${item.series.label||`${item.series.position}番目`}`);card.append(badge);}
  });
  updateDownloadButtons();
  loadThumbnails();
  patchAvailability();
  if(offlineLibrary)return;
  videoPreviews = mountVideoPreviews(node, { native, api, authenticatedBlob, trackPreview:(id,video)=>trackAsset(id,'preview')?.video(video) });
  videoPreviews.setPaused('native', !nativeAppActive);
}

async function openTransferDestination(destination){
  const ctx=catalogContext();
  let shelf=shelves.find(s=>s.id===destination.shelfId);
  if(!shelf){await refresh();shelf=shelves.find(s=>s.id===destination.shelfId);}
  if(!ctx.current()||!shelf)throw Error('追加先の本棚が見つからないか、閲覧権限が変更されています。');
  await requirePrivateShelf(shelf,{force:true});if(!ctx.current())return;
  historyMode=false;historyRows=[];activePlaylist='';playlistDraft=null;activeShelf=shelf.id;activeSeries='';seriesReturnView=null;filter='all';search='';document.querySelector('#search').value='';
  const result=offlineLibrary?(applyOfflineShelf(),renderNav(),renderItems(true),{status:'updated'}):await refresh();
  if(!ctx.current())return;
  if(result?.status!=='updated'&&result?.status!=='offline')throw Error('追加先を開けませんでした。もう一度お試しください。');
  if(destination.seriesId){if(!series.some(s=>s.id===destination.seriesId&&s.shelfId===shelf.id))throw Error('追加先シリーズは移動または削除されています。');openLibrarySeries(destination.seriesId);}
}
function openLibrarySeries(id){
  rememberCollectionLocation();
  const finishNavigation=libraryHistory.begin();
  if(!activeSeries)seriesReturnView={filter,search};
  activeSeries=id;filter='all';search='';document.querySelector('#search').value='';renderItems(true);document.querySelector('.series-folder-name h2')?.focus({preventScroll:true});if(!restoreCollectionLocation())document.querySelector('.collection')?.scrollIntoView({block:'start'});finishNavigation();
}
function leaveLibrarySeries(){
  if(activePlaylist){if(activePlaylist==='index')selectShelf(null);else openPlaylistView();return;}
  if(!activeSeries)return;
  rememberCollectionLocation();
  const finishNavigation=libraryHistory.begin();
  const current=series.find(s=>s.id===activeSeries);
  if(current?.parentId&&series.some(s=>s.id===current.parentId)){activeSeries=current.parentId;filter='all';search='';document.querySelector('#search').value='';}
  else{activeSeries='';if(seriesReturnView){({filter,search}=seriesReturnView);seriesReturnView=null;document.querySelector('#search').value=search;}}
  renderItems(true);document.querySelector('#collection-title')?.focus({preventScroll:true});restoreCollectionLocation();finishNavigation();
}
function manageSeries(create=false){
  const actor=getSession()?.user.id,endpoint=getEndpoint(),selected=!create&&series.find(s=>s.id===activeSeries && s.role!=='viewer');
  openSeriesManager({dialog,api,esc,shelves,initialShelfId:series.find(s=>s.id===activeSeries)?.shelfId??shelves.find(s=>s.id===activeShelf && s.role!=='viewer')?.id,initialSeriesId:selected?.id,initialParentId:create?activeSeries:null,onChanged:refresh,isCurrent:()=>getSession()?.user.id===actor && getEndpoint()===endpoint});
}

function openCreateShelf(onCreated) {
  const node = dialog('新しい本棚', `<form class="modal-body" id="shelf-form"><p class="muted">テーマや楽しむ相手に合わせて、本棚を分けられます。</p><label>本棚の名前<input name="name" maxlength="100" required placeholder="例：週末の映画と読書"></label><label>説明 <span class="optional">任意</span><textarea name="description" maxlength="500" rows="3" placeholder="どんなものを集める本棚ですか？"></textarea></label><p class="form-error" role="alert" hidden></p><div class="modal-actions"><button class="button primary" type="submit">${icon('plus')}本棚を作成</button></div></form>`);
  node.querySelector('form').setAttribute('data-unsaved','');
  node.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const form = e.currentTarget, button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const result = await api('/shelves', { method: 'POST', body: { name: form.elements.name.value.trim(), description: form.elements.description.value.trim() } });
      activeShelf = result.id;activeSeries='';activePlaylist='';historyMode=false;seriesReturnView=null;
      node.close();
      await refresh();
      toast('本棚を作成しました。');
      if(typeof onCreated==='function')onCreated();
    } catch (error) { const box = form.querySelector('.form-error'); box.textContent = error.message; box.hidden = false; }
    finally { button.disabled = false; }
  };
}
function openUpload(initialFiles) {
  const editable=shelves.filter(s=>s.role!=='viewer');if(!editable.length)return openCreateShelf(()=>openUpload(initialFiles));
  const actor=getSession(),endpoint=getEndpoint(),isCurrent=()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint;
  return openUploadDialog({dialog,api,upload,shelves:editable,activeShelf:series.find(s=>s.id===activeSeries)?.shelfId??activeShelf,initialSeriesId:series.find(s=>s.id===activeSeries)?.id,initialFiles:Array.isArray(initialFiles)?initialFiles:undefined,config,esc,bytes,icon,processingLabel,isCurrent,onChanged:async()=>{if(isCurrent())await refresh();},toast});
}
async function openMembers(requestedShelfId = activeShelf) {
  const shelf = shelves.find(s => s.id === (typeof requestedShelfId === 'string' ? requestedShelfId : activeShelf));
  if (!shelf) return;
  const node = dialog(`${shelf.name} の共有設定`, `<div class="modal-body"><p class="muted">登録済みのアカウントをメールアドレスで追加します。</p><div class="permission-note"><strong>管理者</strong> 閲覧・追加・削除・メンバー管理<br><strong>編集者</strong> 閲覧・追加・削除　 <strong>閲覧者</strong> 閲覧のみ</div><div id="member-list" class="member-list">読み込み中…</div><form id="member-form"><label>メンバーを追加<input name="email" type="email" required placeholder="member@example.com" autocomplete="off"></label><div class="member-add-row"><select name="role" aria-label="追加するメンバーの権限"><option value="viewer">閲覧者</option><option value="editor">編集者</option></select><button class="button primary" type="submit">${icon('plus')}追加する</button></div><p class="form-error" role="alert" hidden></p></form></div>`);
  async function reload() {
    const response = await api(`/shelves/${shelf.id}/members`);
    if (!node.isConnected) return;
    node.querySelector('#member-list').innerHTML = response.members.map(m => `<div class="member-row"><span class="avatar small">${esc(m.name.slice(0, 1))}</span><div class="member-name"><strong>${esc(m.name)}</strong><small>${esc(m.email)}</small></div>${m.role === 'owner' ? '<span class="role-badge">管理者</span>' : `<select data-role="${m.id}" aria-label="${esc(m.name)}の権限"><option value="viewer" ${m.role === 'viewer' ? 'selected' : ''}>閲覧者</option><option value="editor" ${m.role === 'editor' ? 'selected' : ''}>編集者</option></select><button class="icon-button" data-remove="${m.id}" aria-label="${esc(m.name)}の共有を解除">${icon('close')}</button>`}</div>`).join('');
    node.querySelectorAll('[data-role]').forEach(select => { select.onchange = async () => {
      select.disabled = true;
      try { await api(`/shelves/${shelf.id}/members/${select.dataset.role}`, { method: 'PATCH', body: { role: select.value } }); toast('権限を変更しました。'); }
      catch (error) { report(error); }
      await reload().catch(report);
    }; });
    for (const member of response.members.filter(member => member.role !== 'owner')) {
      const row = node.querySelector(`[data-role="${member.id}"]`).parentElement;
      const transfer = document.createElement('button'); transfer.type = 'button'; transfer.className = 'text-button owner-transfer'; transfer.textContent = '管理を引き継ぐ';
      transfer.onclick = () => {
        const confirm = dialog('本棚の管理を引き継ぐ', `<form class="modal-body"><p>「${esc(shelf.name)}」の管理者を${esc(member.name)}さんに変更します。あなたは編集者になり、共有設定を変更できなくなります。</p><label>現在のパスワード<input name="currentPassword" type="password" autocomplete="current-password" required maxlength="128"></label><p class="form-error" role="alert" hidden></p><button class="button primary" type="submit">管理者を変更する</button></form>`);
        confirm.querySelector('form').onsubmit = async event => {
          event.preventDefault(); const form = event.currentTarget, button = form.querySelector('button'), error = form.querySelector('.form-error'); button.disabled = true; error.hidden = true;
          try { await api(`/shelves/${shelf.id}/owner`, { method: 'PUT', body: { userId: member.id, currentPassword: form.elements.currentPassword.value } }); form.reset(); confirm.close(); node.close(); await refresh(); toast('本棚の管理を引き継ぎました。'); }
          catch (err) { error.textContent = err.message; error.hidden = false; button.disabled = false; }
        };
      };
      row.append(transfer);
    }
    node.querySelectorAll('[data-remove]').forEach(button => { button.onclick = async () => {
      const member = response.members.find(m => m.id === button.dataset.remove);
      if (!window.confirm(`${member.name} さんの「${shelf.name}」へのアクセスを解除しますか？`)) return;
      button.disabled = true;
      try { await api(`/shelves/${shelf.id}/members/${member.id}`, { method: 'DELETE' }); await reload(); await refresh(); toast('本棚の共有を解除しました。'); }
      catch (error) { report(error); button.disabled = false; }
    }; });
  }
  node.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const form = e.currentTarget, button = form.querySelector('button'), errorBox = form.querySelector('.form-error');
    button.disabled = true;
    errorBox.hidden = true;
    try {
      await api(`/shelves/${shelf.id}/members`, { method: 'POST', body: { email: form.elements.email.value.trim(), role: form.elements.role.value } });
      form.reset(); await reload(); await refresh(); toast('メンバーを追加しました。');
    } catch (error) { errorBox.textContent = error.message; errorBox.hidden = false; }
    finally { button.disabled = false; }
  };
  try { await reload(); } catch (error) { node.querySelector('#member-list').textContent = error.message; }
}
function deleteItem(item) {
  const node = dialog('コンテンツを削除', `<div class="modal-body"><p>「${esc(item.title)}」を本棚から削除します。共有している全員が閲覧できなくなります。</p><p class="muted">この操作は元に戻せません。</p><p class="form-error" role="alert" hidden></p><div class="modal-actions"><button id="confirm-delete" class="button danger">${icon('trash')}削除する</button></div></div>`);
  node.querySelector('#confirm-delete').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await api(`/items/${item.id}`, { method: 'DELETE' }); node.close(); await refresh(); toast('コンテンツを削除しました。'); }
    catch (error) { const box = node.querySelector('.form-error'); box.textContent = error.message; box.hidden = false; node.querySelector('#confirm-delete').disabled = false; }
  };
}
async function openViewer(item,{location:targetLocation,startAtBeginning=false,autoplay=true,background=false,playbackOrder,transferred,reuseScreen,canOpen=()=>true,commitOpen=()=>true,playlistId=activePlaylist&&activePlaylist!=='index'?activePlaylist:null}={}) {
  if(!canOpen())return false;
  if(!item||item.offlineUnavailable)return;
  if(!item.shelfId){try{const cached=await(await offlineCatalog()).load(offlinePartition(getEndpoint(),getSession().user.id));const known=cached?.items?.find(i=>i.id===item.id);if(known)item={...known,...item,shelfId:known.shelfId};}catch{/* Content authorization still runs on the server. */}}
  const shelf=shelves.find(s=>s.id===item.shelfId);
  if(!shelf&&isOfflineSession()){toast('本棚情報が端末にありません。オンラインで一覧を同期してから開いてください。');return;}
  try{await requirePrivateShelf(shelf,{force:activeShelf!==shelf?.id&&!reuseScreen});}catch(error){toast(error.message);return;}
  if(!canOpen())return false;
  if(nativePlayerAvailable()&&isTimedKind(item.kind)){
    document.querySelectorAll('.viewer-screen').forEach(screen=>screen.close());
    const preparing=dialog('再生を準備しています','<div class="modal-body"><p class="native-playback-status" role="status">アクセス権・続き位置・端末の保存データを確認しています…</p></div>');
    let cancelled=false;preparing.addEventListener('close',()=>{cancelled=true;},{once:true});
    try{await flushProgress();await openNativePlayback(item,{restart:startAtBeginning,startMs:targetLocation?.startMs,continuous:seriesContinuous,analytics:config.analytics?.enabled===true,version:config.version,playlistId,
      isCurrent:()=>!cancelled,progress:(received,total)=>{if(!cancelled)preparing.querySelector('.native-playback-status').textContent=`暗号化データをネイティブ再生用に準備しています… ${Math.floor(received/total*100)}%`;}});preparing.close();}
    catch(error){if(!cancelled){preparing.querySelector('.native-playback-status').textContent=error.message;}}
    return;
  }
  const backgroundContinuation=background || Boolean(reuseScreen?.isMinimized);
  const progressActor=getSession()?.user.id,progressServer=getEndpoint();
  const playbackScope=progressServer+'|'+progressActor;
  const order=isTimedKind(item.kind)?playbackOrder?.scope===playbackScope?playbackOrder:createPlaybackOrder({scope:playbackScope,modes:transferred?{repeat:transferred.repeat,shuffle:false}:loadPlaybackModes(localStorage,playbackScope)}):null;
  const isPdf = item.mimeType === 'application/pdf';
  const reusing=Boolean(reuseScreen?.isConnected&&reuseScreen.open);
  const finishNavigation=reusing?()=>libraryHistory.update():libraryHistory.begin();
  if(!reusing)document.querySelectorAll('.viewer-screen').forEach(screen=>screen.close());
  videoPreviews?.setPaused('viewer', true);
  const releaseUpdate = reusing?()=>{}:beginUpdateActivity();
  let node;
  try { node = reusing?reuseScreen:createViewerScreen({title:item.title,kind:item.kind,onClose:()=>{forgetPlayback();releaseUpdate();videoPreviews?.setPaused('viewer',false);libraryHistory.closedViewer();}}); }
  catch (error) { releaseUpdate(); throw error; }
  if(!reusing){node.dataset.assetId=item.id;finishNavigation();}
  if(backgroundContinuation)node.minimize();
  const oldRelease=node.releaseAsset,epoch=(node.assetSequence??node.assetEpoch??0)+1;node.assetSequence=epoch;node.pendingAsset=epoch;
  if(!reusing)node.assetEpoch=epoch;
  const body=reusing?document.createElement('div'):node.querySelector('.viewer-body');body.classList.add('viewer-body');if(reusing){body.style.visibility='hidden';body.style.pointerEvents='none';node.append(body);}
  const assetMeta=document.createElement('div'),assetTools=document.createElement('div');assetMeta.hidden=assetTools.hidden=reusing;node.querySelector('.viewer-meta').append(assetMeta);node.querySelector('.viewer-tools').append(assetTools);body.assetTools=assetTools;
  let committed=false,released=false,startMedia;
  const validAsset=()=>node.isConnected&&!released&&(committed?node.assetEpoch===epoch:node.pendingAsset===epoch&&canOpen());
  function commit(options){if(committed)return true;if(!validAsset()||!commitOpen())return false;committed=true;node.assetEpoch=epoch;oldRelease?.(options);node.setAsset(item);node.dataset.assetId=item.id;assetMeta.hidden=assetTools.hidden=false;body.style.visibility='';body.style.pointerEvents='';node.releaseAsset=releaseAsset;if(reusing)finishNavigation();startMedia?.();return true;}
  function releaseAsset({preserveMedia=false}={}){if(released)return;released=true;node.removeEventListener('close',releaseAsset);preloader?.dispose();seriesNavigation.dispose();progress?.dispose();tracker?.dispose();cleanup?.({preserveMedia});discardUnclaimed();const media=body.querySelector('video,audio');if(!preserveMedia)media?.pause();downloaded?.dispose();if(downloaded&&media&&!preserveMedia){media.removeAttribute('src');media.load();}assetMeta.remove();assetTools.remove();if(!preserveMedia)body.remove();}
  node.addEventListener('close',releaseAsset,{once:true});
  body.innerHTML='<p class="viewer-loading" role="status">読み込んでいます…</p>';
  const tracker = trackAsset(item.id);
  let cleanup,progress,downloaded,preloader,unclaimedMedia,suspendedReading=false;
  const discardUnclaimed=()=>{if(!unclaimedMedia)return;unclaimedMedia.stream.dispose();unclaimedMedia.video.removeAttribute('src');unclaimedMedia.video.load();unclaimedMedia=null;};
  const seriesNavigation=mountSeriesNavigation({node,body,meta:assetMeta,item,api:libraryRead,esc,open:(target,options)=>openViewer(target,{...options,playlistId,transferred}),loadContext:()=>transferred?
      api('/playback-handoff/queue',{method:'POST',body:{ids:transferred.queue},diagnostics:false}).then(({items})=>handoffContext(items,item.id,transferred.queueId)):playlistId?playlistPlaybackContext(playlistId,item.id):libraryRead(`/items/${item.id}/series`),preload:target=>preloader?.preload(target),order,onModes:value=>savePlaybackModes(localStorage,playbackScope,value),enabled:transferred?.continuous??seriesContinuous,onEnabled:value=>{seriesContinuous=value;},
    isCurrent:()=>validAsset()&&getSession()?.user.id===progressActor && getEndpoint()===progressServer,isActive:()=>!native && isTimedKind(item.kind) || nativeAppActive && !document.hidden,beforeMove:()=>progress?.checkpoint()});

  const progressBar=document.createElement('div');progressBar.className='resume-toolbar';
  progressBar.innerHTML='<span class="resume-status" role="status">続き位置を確認しています…</span><button class="text-button" type="button" disabled>最初から</button>';
  assetMeta.append(progressBar);
  const resumeStatus=progressBar.querySelector('.resume-status'),restart=progressBar.querySelector('button');
  const updateStatus=state=>{
    const messages={pending:'続き位置はこの端末に保存しています。',conflict:'別の端末にも続き位置があります。どちらから続けるか選べます。',forbidden:'続き位置を保存する権限がありません。',unauthorized:'続き位置を保存するには再ログインが必要です。',saved:'続き位置を保存しました。'};
    if(node.isConnected)resumeStatus.textContent=messages[state] || state;
    progressBar.querySelector('.progress-conflict-actions')?.remove();
    if(state==='conflict'&&node.isConnected){const actions=document.createElement('div');actions.className='progress-conflict-actions';for(const [choice,label]of [['local','この端末の続き'],['remote','別の端末の続き']]){const button=document.createElement('button');button.type='button';button.className='text-button';button.textContent=label;button.onclick=async()=>{if(!progress?.resolveConflict||!validAsset())return;actions.querySelectorAll('button').forEach(control=>control.disabled=true);try{await progress.resolveConflict(choice);if(!validAsset())return;if(choice==='remote'){progress.bind(()=>null);await openViewer(item,{autoplay:false,playbackOrder:order,playlistId,reuseScreen:node});}else updateStatus('saved');}catch(error){if(validAsset()){if(progress?.conflicted)updateStatus('conflict');else if(error.code==='PROGRESS_PENDING')updateStatus('pending');else if(error.code==='PROGRESS_FORBIDDEN')updateStatus('forbidden');resumeStatus.textContent=error.message;actions.querySelectorAll('button').forEach(control=>control.disabled=false);}}};actions.append(button);}progressBar.append(actions);}
  };
  restart.onclick=()=>{seriesNavigation.cancel();cleanup?.restart?.();};
  const onError = error => {
    if (!validAsset()){releaseAsset();return;}
    discardUnclaimed();
    seriesNavigation.cancel();
    tracker?.error();
    body.querySelector('.viewer-loading')?.remove();
    body.querySelector('.pdf-loading')?.remove();
    body.querySelector('.viewer-error')?.remove();
    const errorBox = document.createElement('div');
    errorBox.className = 'viewer-error';
    errorBox.setAttribute('role', 'alert');
    errorBox.textContent = error.message || 'コンテンツを開けませんでした。閉じて、もう一度お試しください。';
    if(typeof error.retry==='function'){const retry=document.createElement('button');retry.type='button';retry.className='button secondary';retry.textContent='もう一度読み込む';retry.onclick=()=>{errorBox.remove();Promise.resolve().then(error.retry).catch(onError);};errorBox.append(retry);}
    body.prepend(errorBox);if(reusing&&!committed){releaseAsset();toast(error.message||'次の作品を開けませんでした。もう一度お試しください。');}
  };
  try {
    downloaded=await openDownloaded(item,reason=>{
      if(!validAsset())return;
      if(reusing&&!committed){onError(new Error('次の作品の保存データを利用できません。もう一度お試しください。'));return;}
      if(reason!=='background'||isTimedKind(item.kind)){node.close();return;}
      suspendedReading=true;
      void progress?.checkpoint();progress?.bind(()=>null);cleanup?.();cleanup=undefined;downloaded?.dispose();
      body.replaceChildren();const placeholder=document.createElement('p');placeholder.className='viewer-loading';placeholder.setAttribute('role','status');placeholder.textContent='本を再開しています…';body.append(placeholder);
      node.resumeReading=()=>{node.resumeReading=null;if(validAsset())void openViewer(item,{autoplay:false,playlistId,reuseScreen:node}).catch(onError);};
    });
    if(!validAsset()){downloaded?.dispose();releaseAsset();return;}
    if(suspendedReading){downloaded?.dispose();return;}
    if(downloaded){item.pageCount=downloaded.manifest.pageCount;item.size=downloaded.manifest.files.reduce((n,file)=>n+file.size,0);}
    const preparedBook=!downloaded?node.nextBook?.take(item.id):null;node.nextBook=null;
    if(!isTimedKind(item.kind)){preloader=createBookPreloader({pages:(id,signal)=>api(`/items/${id}/pages`,{signal,diagnostics:false}),blob:authenticatedBlob,current:()=>validAsset()&&!offlineLibrary&&getSession()?.user.id===progressActor&&getEndpoint()===progressServer});node.nextBook=preloader;void seriesNavigation.ready.then(()=>seriesNavigation.preloadNext?.());}
    progress=await openProgress(item,{startAtBeginning,status:updateStatus,saved:position=>{
      if(getSession()?.user.id!==progressActor || getEndpoint()!==progressServer)return;
      const current=items.find(row=>row.id===item.id);
      if(position&&(current?.progress?.revision??0)>position.revision)return;
      if(current)current.progress=position;
      item.progress=position;
      const card=document.querySelector(`[data-open="${item.id}"] .card-progress`);if(card)card.textContent=progressLabel(item,position);
    }});
    if(targetLocation){progress.initial={...progress.initial,...(targetLocation.startMs!==undefined?{positionMs:targetLocation.startMs,completed:false}:{}),...(targetLocation.page?{page:targetLocation.page,scrollX:targetLocation.box?.[0]??0,scrollY:targetLocation.box?.[1]??0}:{}),...(targetLocation.chapter!==undefined?{page:targetLocation.chapter+1,element:targetLocation.element,textOffset:targetLocation.textOffset??0,scrollX:0,scrollY:0}:{})};}
    if(progress.conflicted)updateStatus('conflict');
    if(!validAsset()){releaseAsset();return;}
    if(suspendedReading)return;
    if(!progress.conflicted&&startAtBeginning){resumeStatus.textContent='この作品の先頭から再生・閲覧しています。';}
    else if(!progress.conflicted&&progress.initial)resumeStatus.textContent=progressLabel(item,progress.initial)+'（自動で復元）';
    else if(resumeStatus.textContent==='続き位置を確認しています…')resumeStatus.textContent='閲覧中は続き位置を自動保存します。';
    if (item.kind === 'image-book') {
      cleanup = openImageBook(body, item, onError, tracker,progress,downloaded,seriesNavigation,preparedBook);
      const base=cleanup,stopAiReader=mountAiReader({body,item,api,dialog,highlight:targetLocation,openDetails:()=>openAiDetails(item)});cleanup=Object.assign(()=>{stopAiReader();base();},base);
    } else if (item.kind === 'epub') {
      const { openEpub } = await import('./epub-reader.js');
      if (!validAsset()){releaseAsset();return;}
      if(suspendedReading)return;
      cleanup = openEpub(body,item,onError,tracker,progress,downloaded,seriesNavigation);
    } else if (isPdf) {
      const { openPdf } = await import('./pdf-reader.js');
      if (!validAsset()){releaseAsset();return;}
      if(suspendedReading)return;
      cleanup = await openPdf(body, item, onError, tracker,progress,downloaded,seriesNavigation);
      const base=cleanup,stopAiReader=mountAiReader({body,item,api,dialog,highlight:targetLocation,openDetails:()=>openAiDetails(item)});cleanup=Object.assign(()=>{stopAiReader();base();},base);
    } else {
      const prepared=!downloaded?node.nextMedia?.take(item.id):null;node.nextMedia=null;
      unclaimedMedia=prepared;
      let ticket=null;if(!downloaded){try{ticket=await api(`/items/${item.id}/playback-ticket`,{method:'POST',diagnostics:!prepared,...(prepared?{body:{ticket:new URL(prepared.ticket.url,location.origin).searchParams.get('ticket')}}:{})});}catch(error){if(!prepared||![404,409,410].includes(error.status))throw error;ticket=await api(`/items/${item.id}/playback-ticket`,{method:'POST'});}}
      let adopted=prepared&&prepared.ticket.url===ticket?.url&&prepared.ticket.hlsUrl===ticket?.hlsUrl?prepared:null;if(prepared&&!adopted)discardUnclaimed();
      if (!validAsset()){releaseAsset();return false;}
      const {attachVideoStream}=await import('./video-stream.js');
      const {isPictureInPicture}=await import('./media-session.js');
      preloader=createMediaPreloader({api,absoluteUrl,attach:attachVideoStream,scope:playbackScope,current:()=>validAsset()&&!offlineLibrary&&getSession()?.user.id===progressActor&&getEndpoint()===progressServer,quality:()=>loadQualityPreference(getEndpoint(),getSession()?.user.id)});
      if(!validAsset()){releaseAsset();return false;}
      const retained=item.kind==='video'&&isPictureInPicture(node.activeMedia?.video)?node.activeMedia:null;
      // A browser PiP window belongs to its original video element. Commit the
      // transition before changing that element; pending preparation can cancel.
      if(retained){discardUnclaimed();adopted=null;if(!commit({preserveMedia:true})){releaseAsset();return false;}}
      let stream=adopted?.stream,stopNetworkQuality;
      const renew=previous=>api(`/items/${item.id}/playback-ticket`,{method:'POST',...(previous?{body:{ticket:new URL(previous.url,location.origin).searchParams.get('ticket')}}:{}),signal:AbortSignal.timeout(5000)});
      const player=mountVideoPlayer(body,{onError,media:retained?.video??adopted?.video,retainedHost:retained?.body,preservePictureInPicture:Boolean(retained),active:false,focus:!reusing,kind:item.kind,title:item.title,assetId:item.id,preferencesScope:playbackScope,playback:seriesNavigation,onNavigate:direction=>seriesNavigation.navigate(direction),editNavigation:()=>openNavigationEditor({item,api,dialog,esc}),reconnect:async()=>{body.querySelector('.viewer-error')?.remove();if(downloaded)return downloaded.reconnect();await stream.reconnect();return null;}});
      let coverUrl;const coverRequest=new AbortController();
      // Artwork is optional: a slow thumbnail must never delay the media source,
      // progress binding, controls, or the viewer's cleanup registration.
      libraryThumbnail(item,coverRequest.signal).then(blob=>{
        if(!blob||!node.isConnected||coverRequest.signal.aborted)return;
        coverUrl=URL.createObjectURL(blob);player.setArtwork(coverUrl);
        if(item.kind==='audio'){const image=player.surface.querySelector('img');image.src=coverUrl;image.hidden=false;}
      }).catch(()=>{});
      const video = player.video;
      const stopAiPlayer=mountAiPlayer({body,tools:assetTools,item,video,api,openDetails:()=>openAiDetails(item)});
      let stopResume=()=>{},stopHandoff=()=>{};
      const backgroundOptions={key:progressServer+'|'+progressActor+'|'+item.id,id:item.id,loadArtwork:async(_state,signal)=>{
        if(getSession()?.user.id!==progressActor||getEndpoint()!==progressServer)return null;
        const saved=await downloadedThumbnail(item.id).catch(()=>null);if(signal.aborted||getSession()?.user.id!==progressActor||getEndpoint()!==progressServer)return null;
        return saved||(!offlineLibrary?authenticatedBlob(item.thumbnailUrl??`/api/v1/items/${item.id}/thumbnail`,signal):null);
      }};
        if(item.kind==='video')api(`/items/${item.id}/replay-heatmap`).then(value=>player.setHeatmap(value)).catch(()=>{/* Playback never depends on aggregate availability. */});
      const videoProgress=bindVideoProgress(video,progress,{waitForMetadata:Boolean(retained)});
      const stopNavigation=item.kind==='video'?loadVideoNavigation({id:item.id,api,blob:authenticatedBlob,set:player.setNavigation,isCurrent:()=>node.isConnected&&getSession()?.user.id===progressActor&&getEndpoint()===progressServer}):()=>{};
      cleanup=({preserveMedia=false}={})=>{stopAiPlayer();stopResume();stopHandoff();coverRequest.abort();stopNetworkQuality?.();stopNavigation();videoProgress();stream?.dispose({preserveMedia});player.dispose({preserveMedia});if(coverUrl)URL.revokeObjectURL(coverUrl);};cleanup.restart=()=>videoProgress.restart();
      unclaimedMedia=null;
      // Do not start a hidden candidate before the user can still cancel it.
      let started=false;
      startMedia=()=>{if(started)return;started=true;player.activate();node.activeMedia={video,body};stopResume=bindPlaybackResume(video,item);node.bindBackground(video,backgroundOptions);tracker?.video(video,player.surface);seriesNavigation.bindVideo(video,{autoplay});
        if(transferred&&Number.isFinite(transferred.rate))video.playbackRate=transferred.rate;
        if(shelf&&!shelf.private&&!offlineLibrary)stopHandoff=playbackHandoff?.bind({media:video,item,tools:assetTools,current:()=>validAsset()&&node.activeMedia?.video===video,
          queue:async()=>{await seriesNavigation.ready;return seriesNavigation.handoffQueue();}})??(()=>{});
      };
      if(downloaded){
        video.src=downloaded.url(0);
        tracker?.quality({selectedQuality:downloaded.manifest.files[0].quality??'download',actualQuality:downloaded.manifest.files[0].quality??'download',streamKind:'download'});
      }else {
        const qualityEndpoint=getEndpoint(),qualityUser=getSession()?.user.id;
        const streamOptions={ticket,absoluteUrl,renew,onError,initialQuality:loadQualityPreference(qualityEndpoint,qualityUser),onChoose:value=>saveQualityPreference(qualityEndpoint,qualityUser,value),onQuality:value=>tracker?.quality(value),onOptions:options=>player.setQuality(options,value=>stream?.choose(value))};
        if(adopted){stream=adopted.stream;stream.adopt(streamOptions);}else stream=attachVideoStream(video,streamOptions);
        if(item.kind==='video')stopNetworkQuality=mountNetworkQuality(body.querySelector('.player-controls'),qualityEndpoint,qualityUser,value=>stream?.choose(value));
      }
      if(downloaded)video.setAttribute('controlsList','nodownload');
      if(committed)startMedia();
      if(reusing&&video.readyState<3)await new Promise(resolve=>{const done=()=>{clearTimeout(timeout);node.removeEventListener('close',done);video.removeEventListener('canplay',done);video.removeEventListener('error',done);resolve();};node.addEventListener('close',done,{once:true});const timeout=setTimeout(done,8000);video.addEventListener('canplay',done,{once:true});video.addEventListener('error',done,{once:true});});
      node.nextMedia=preloader;void seriesNavigation.ready.then(()=>seriesNavigation.preloadNext?.());
    }
    if(reusing&&!isTimedKind(item.kind)&&!committed)await new Promise(resolve=>{const ready=()=>body.querySelector('.image-page:not([hidden]),canvas:not([hidden]),.epub-flow > *,.viewer-error');if(ready()){resolve();return;}const done=()=>{observer.disconnect();clearTimeout(timeout);node.removeEventListener('close',done);resolve();},observer=new MutationObserver(()=>{if(ready()||!validAsset())done();});observer.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});node.addEventListener('close',done,{once:true});const timeout=setTimeout(done,12000);});
    if(!commit()){releaseAsset();return false;}
    restart.disabled=false;
    if(downloaded){const badge=document.createElement('span');badge.className='download-source';badge.textContent='端末の暗号化データを使用（7日間の閲覧許可）';progressBar.prepend(badge);}
  } catch (error) { onError(error); }
  if(!committed&&!reusing&&validAsset())commit();
  if(!committed)releaseAsset();
  return committed;
}
async function playlistPlaybackContext(id,assetId){
  if(!offlineLibrary)return api('/playlists/'+id+'/playback?assetId='+assetId);
  return playlistContext(playlists,offlineLibraryData?.items??items,id,assetId);
}
async function updateDownloadButtons(){
  await document.querySelector('.asset-action-menu')?.refreshDownloadState?.();
}
function openAssetActions(item,position){
  if(!item||item.pending)return;
  const actor=getSession(),endpoint=getEndpoint(),current=()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint;
  const editable=!offlineLibrary&&item.role!=='viewer';
  if(!native)return openAssetContextMenu({title:item.title,position,anchor:document.querySelector(`[data-open="${item.id}"]`),actions:[
    {label:'名前を変更',disabled:!editable,run:()=>openAssetRename({item,dialog,api,esc,current,onChanged:refresh,toast})},
    {label:'プレイリストに追加',disabled:offlineLibrary,run:()=>addAssetToPlaylist(item)},
    {label:'暗号化ダウンロード',disabled:offlineLibrary||item.downloadReady===false,run:()=>openDownload(item)},
    {label:'削除',disabled:!editable,danger:true,run:()=>deleteItem(item)},
    {label:'プロパティ',run:()=>openAssetDetails(item)},
    ...(historyMode?[{label:'閲覧履歴から非表示',disabled:offlineLibrary,run:()=>hideRecentHistory(item.id)}]:[])
  ]});
  const node=dialog(item.title,`<div class="modal-body asset-action-list"><button class="asset-action action-download" disabled>${icon('download')}<span>保存状態を確認しています…</span></button><button class="asset-action action-unregister" hidden>${icon('trash')}<span>端末のダウンロードを解除</span></button>${editable?`<button class="asset-action action-delete danger-text">${icon('trash')}<span>サーバーから作品を削除</span></button>`:''}${offlineLibrary?'':'<button class="asset-action action-playlist">'+icon('plus')+'<span>プレイリストに追加</span></button>'}${historyMode?'<button class="asset-action action-hide-history">閲覧履歴から非表示</button>':''}<button class="asset-action action-details">${icon('more')}<span>詳細を表示</span></button><p class="muted action-status" role="status"></p></div>`,'asset-action-menu');
  const hideHistory=node.querySelector('.action-hide-history');if(hideHistory){hideHistory.disabled=offlineLibrary;hideHistory.onclick=async()=>{try{await hideRecentHistory(item.id);node.close();}catch(error){report(error);}};}
  const download=node.querySelector('.action-download'),unregister=node.querySelector('.action-unregister'),status=node.querySelector('.action-status');
  const act=fn=>()=>{node.close();if(current())fn();};
  download.onclick=act(()=>openDownload(item));unregister.onclick=act(()=>removeAssetDownload(item));node.querySelector('.action-details').onclick=act(()=>openAssetDetails(item));
  if(editable)node.querySelector('.action-delete').onclick=act(()=>deleteItem(item));
  const addPlaylist=node.querySelector('.action-playlist');if(addPlaylist)addPlaylist.onclick=act(()=>addAssetToPlaylist(item));
  node.refreshDownloadState=async()=>{
    try{const row=(await listDownloads()).find(row=>row.assetId===item.id);if(!node.isConnected||!current())return;
      const ready=row?.state==='ready';download.hidden=ready;download.disabled=offlineLibrary||item.downloadReady===false;download.querySelector('span').textContent=row?'ダウンロードを再開':'暗号化ダウンロード';unregister.hidden=!row;
      status.textContent=item.downloadReady===false?'原本で再生できます。ダウンロードは変換完了後に利用できます。':ready?'端末に暗号化保存済み':row?'取得途中のデータがあります。再開・解除できます。':offlineLibrary?'オフライン中は新しくダウンロードできません。':'';
    }catch{if(node.isConnected&&current()){download.disabled=offlineLibrary||item.downloadReady===false;download.querySelector('span').textContent='暗号化ダウンロード';status.textContent='保存状態を確認できませんでした。';}}
  };
  node.refreshDownloadState();
}
async function hideRecentHistory(id){await api('/history/'+id,{method:'DELETE'});cacheRecentHistory(historyRows.filter(row=>row.id!==id));await refresh();}
function removeAssetDownload(item){
  const actor=getSession(),endpoint=getEndpoint(),current=()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint;
  const node=dialog('端末のダウンロードを解除',`<div class="modal-body"><p>「${esc(item.title)}」の、この端末に保存した暗号化データを削除します。サーバーの原本・閲覧履歴は削除しません。</p><p class="muted">この保存データを再生中なら停止します。再取得にはサーバーへの接続が必要です。</p><p class="form-error" hidden role="alert"></p><div class="modal-actions"><button class="button danger confirm-unregister">端末の保存を解除</button></div></div>`);
  node.querySelector('.confirm-unregister').onclick=async e=>{if(!current())return;e.currentTarget.disabled=true;try{await removeDownload(item.id);if(!current())return;node.close();await refreshNativePlayback();if(offlineLibrary)await renderOfflineLibrary();toast('この端末のダウンロードを解除しました。');}catch(error){if(node.isConnected&&current()){node.querySelector('.form-error').hidden=false;node.querySelector('.form-error').textContent=error.message;node.querySelector('.confirm-unregister').disabled=false;}}};
}
async function addAssetToPlaylist(item){
  const ctx=catalogContext();
  try{
    const rows=(await api('/playlists')).playlists.filter(p=>!p.mixed&&(!p.kind||p.kind===playlistKind(item)));if(!ctx.current())return;
    if(!rows.length){await openPlaylistView();playlistDraft={title:'',assetIds:[item.id]};renderPlaylistContext();return;}
    const node=dialog('プレイリストに追加',`<form class="modal-body"><label>追加先<select name="playlist">${rows.map(p=>`<option value="${p.id}">${esc(p.title)}${p.assetIds.includes(item.id)?'（追加済み）':''}</option>`).join('')}</select></label><p class="form-error" role="alert" hidden></p><button class="button primary" type="submit">追加</button><button class="text-button create-playlist" type="button">新しいリストを作成</button></form>`);
    node.querySelector('.create-playlist').onclick=async()=>{node.close();if(!ctx.current())return;await openPlaylistView();playlistDraft={title:'',assetIds:[item.id]};renderPlaylistContext();};
    node.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!ctx.current())return;const button=node.querySelector('[type="submit"]');button.disabled=true;
      try{const p=rows.find(p=>p.id===e.currentTarget.elements.playlist.value);if(!p.assetIds.includes(item.id)){if(p.assetIds.length>=1000)throw Error('1,000作品までです。');await api('/playlists/'+p.id,{method:'PUT',body:{revision:p.revision,title:p.title,assetIds:[...p.assetIds,item.id]}});}if(ctx.current()){node.close();await refresh();toast('プレイリストに追加しました。');}}
      catch(error){if(node.isConnected){const box=node.querySelector('.form-error');box.hidden=false;box.textContent=error.message;button.disabled=false;}}
    };
  }catch(error){if(ctx.current())report(error);}
}
function openAssetDetails(item){
  if(!item||item.pending)return;
  const actor=getSession(),endpoint=getEndpoint(),current=()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint;
  const editable=!offlineLibrary&&item.role!=='viewer',kind=item.kind==='video'?'動画':item.kind==='audio'?'音声・音楽':item.kind==='epub'?'EPUB':item.kind==='image-book'?'画像本':'PDF';
  const node=dialog('アセットの詳細',`<div class="modal-body asset-details-body"><h3 class="asset-details-title">${esc(item.title)}</h3><img class="asset-detail-cover" alt="" hidden><dl class="asset-facts"><dt>種類</dt><dd>${esc(kind)}</dd><dt>本棚</dt><dd>${esc(item.shelfName??'端末のダウンロード')}</dd><dt>サイズ</dt><dd>${bytes(item.size)}</dd><dt>追加日</dt><dd>${date(item.createdAt)}</dd>${!isTimedKind(item.kind)?`<dt>ページ／章</dt><dd>${item.pageCount}</dd>`:''}${item.series?`<dt>シリーズ</dt><dd>${esc(item.series.title)} · ${esc(item.series.label||item.series.position)}</dd>`:''}<dt>続き位置</dt><dd>${esc(progressLabel(item,item.progress)||'未閲覧')}</dd><dt>端末保存</dt><dd class="asset-local-state">確認しています…</dd></dl><div class="asset-detail-actions"><button class="button primary detail-open">${icon(isTimedKind(item.kind)?'video':'book')}開く</button><button class="button secondary detail-download" ${offlineLibrary?'disabled':''}>${icon('download')}暗号化ダウンロード</button>${editable&&item.kind==='video'?'<button class="button secondary detail-navigation">チャプター・字幕を編集</button>':''}${editable?`<button class="button secondary detail-rename">タイトルを変更</button><button class="button secondary detail-thumbnail">サムネイルを変更</button><button class="button danger detail-delete">${icon('trash')}削除</button>`:''}</div></div>`,'asset-details-modal');
  if(!offlineLibrary)api('/items/'+item.id+'/thumbnail-job').then(value=>{if(!current()||!node.isConnected||!value.allowed)return;const button=document.createElement('button');button.type='button';button.className='button secondary detail-regenerate-thumbnail';button.textContent='サムネイルを再生成';button.onclick=()=>{node.close();if(current())openThumbnailRegeneration(item,value.job);};node.querySelector('.asset-detail-actions').append(button);}).catch(()=>{});
  const contentButton=document.createElement('button');contentButton.type='button';contentButton.className='button secondary detail-ai';contentButton.textContent='タグ・内容';contentButton.onclick=()=>{node.close();if(current())openAiDetails(item);};node.querySelector('.asset-detail-actions').append(contentButton);
  const controller=new AbortController();let cover;
  node.addEventListener('close',()=>{controller.abort();if(cover)URL.revokeObjectURL(cover);},{once:true});
  const act=fn=>()=>{node.close();if(current())fn();};
  node.querySelector('.detail-open').onclick=act(()=>openViewer(item).catch(report));
  node.querySelector('.detail-download').onclick=act(()=>openDownload(item));
  if(editable){node.querySelector('.detail-rename').onclick=act(()=>openAssetRename({item,dialog,api,esc,current,onChanged:refresh,toast}));node.querySelector('.detail-thumbnail').onclick=act(()=>editThumbnails({items:[item]}));node.querySelector('.detail-delete').onclick=act(()=>deleteItem(item));if(item.kind==='video')node.querySelector('.detail-navigation').onclick=act(()=>openNavigationEditor({item,api,dialog,esc}));}
  listDownloads().then(rows=>{if(node.isConnected&&current()){const saved=rows.find(row=>row.assetId===item.id);node.querySelector('.asset-local-state').textContent=saved?.state==='ready'?'暗号化保存済み':saved?'取得途中・再開できます':'未ダウンロード';}}).catch(()=>{if(node.isConnected)node.querySelector('.asset-local-state').textContent='保存状態を確認できません。';});
  downloadedThumbnail(item.id).catch(()=>null).then(blob=>blob||(!offlineLibrary&&item.thumbnailUrl?authenticatedBlob(item.thumbnailUrl,controller.signal):null)).then(blob=>{if(!blob||!node.isConnected||!current())return;cover=URL.createObjectURL(blob);const image=node.querySelector('img');image.src=cover;image.hidden=false;}).catch(()=>{});
}
function openThumbnailRegeneration(item,previous){
  const ctx=catalogContext(),node=dialog('サムネイルを再生成',`<div class="modal-body"><h3>${esc(item.title)}</h3><p>再生成には処理負荷がかかります。カスタムサムネイルは、保存してある元画像から作り直します。元画像と既存の設定を保持し、成功したら表示を更新します。</p><p class="thumbnail-job-status" role="status"></p><button class="button primary start-thumbnail-job" type="button">再生成する</button></div>`);const status=node.querySelector('.thumbnail-job-status'),button=node.querySelector('.start-thumbnail-job'),controller=new AbortController();let timer;
  const current=()=>node.isConnected&&ctx.current();async function poll(){if(!current())return;try{const value=await api('/items/'+item.id+'/thumbnail-job',{signal:controller.signal});if(!current())return;const job=value.job;status.textContent=job?.state==='complete'?'サムネイルを更新しました。':job?.state==='failed'?job.error||'再生成に失敗しました。':job?.state==='running'?'サムネイルを再生成しています…':'再生成の順番を待っています…';if(job?.state==='complete'){await refresh({background:true});return;}if(job?.state==='failed'){button.disabled=false;return;}timer=setTimeout(poll,2000);}catch(error){if(current()){status.textContent=error.message;button.disabled=false;}}}
  button.onclick=async()=>{if(!current())return;button.disabled=true;try{await api('/items/'+item.id+'/thumbnail-job',{method:'POST',body:{acknowledgeCost:true},signal:controller.signal});if(current())await poll();}catch(error){if(current()){status.textContent=error.message;button.disabled=false;}}};if(previous&&['queued','running'].includes(previous.state)){button.disabled=true;poll();}node.addEventListener('close',()=>{controller.abort();clearTimeout(timer);},{once:true});
}
let bulkDialog;
function openBulkDownload(visible){
  if(offlineLibrary)return;
  if(bulkDialog?.isConnected){bulkDialog.focus();return;}
  const snapshot=downloadableSnapshot(visible);if(!snapshot.length)return;
  const actor=getSession(),endpoint=getEndpoint(),current=()=>getSession()?.token===actor?.token&&getEndpoint()===endpoint,controller=new AbortController();
  const total=snapshot.reduce((sum,item)=>sum+item.size,0);
  const node=bulkDialog=dialog('この一覧を一括ダウンロード',`<div class="modal-body"><p>現在の本棚・検索・種類・シリーズに該当する ${snapshot.length} 件を順番に暗号化保存します。スクロール先や「次の100件」で追加表示する作品も対象です。保存済みはスキップし、取得途中は再開します。</p><p class="muted">合計サイズの概算：${bytes(total)}。動画は標準の保存画質を使用します。画質により容量は変わり、アプリの動画・音声はネイティブ再生用の保存にも容量を使用します。Wi-Fiと端末の空き容量を確認してください。</p><progress class="download-progress" max="100" value="0" aria-label="一括ダウンロードの進行状況"></progress><p class="bulk-status" role="status">開始前に一覧を確認できます。メニューを閉じても転送を継続します。「転送状況」から確認・停止できます。</p><details><summary>対象の作品</summary><ol class="bulk-failures">${snapshot.map(item=>`<li>${esc(item.title)}</li>`).join('')}</ol></details><ul class="bulk-failures bulk-errors"></ul><div class="modal-actions"><button class="button primary bulk-start">一括ダウンロードを開始</button><button class="button secondary bulk-stop" hidden>一時停止</button></div></div>`,'bulk-download-modal');
  let running=false;const start=node.querySelector('.bulk-start'),stop=node.querySelector('.bulk-stop'),status=node.querySelector('.bulk-status'),progress=node.querySelector('progress');
  const changed=value=>{
    if(!node.isConnected)return;
    const done=value.completed+value.skipped+value.failed.length;
    progress.value=Math.min(100,(done+(value.state==='downloading'&&value.totalBytes?Math.max(0,Math.min(1,(value.received??0)/value.totalBytes)):0))/Math.max(1,value.state==='downloading'?snapshot.length:value.total)*100);
    status.textContent=value.state==='finished'?`${value.cancelled?'一時停止しました。':'完了しました。'} 保存 ${value.completed}件・保存済み ${value.skipped}件・失敗 ${value.failed.length}件`:`${done} / ${snapshot.length}件 · ${value.item?.title??''} ${value.state==='skipped'?'（保存済み）':value.state==='failed'?'（失敗・次へ）':value.state==='downloading'&&value.totalBytes?` · ${bytes(value.received??0)} / ${bytes(value.totalBytes)}`:''}`;
    node.querySelector('.bulk-errors').innerHTML=value.failed.slice(0,100).map(row=>`<li>${esc(row.title)}：${esc(row.message)}</li>`).join('');
  };
  node.addEventListener('close',()=>{bulkDialog=null;},{once:true});
  stop.onclick=()=>{controller.abort();stop.disabled=true;};
  start.onclick=async()=>{
    if(running||!current())return;running=true;start.disabled=true;stop.hidden=false;
    try{await requestTransferNotifications();await runBulkDownloads(snapshot,{list:listDownloads,download:downloadToDevice,signal:controller.signal,isCurrent:current,changed,eager:nativeTransfersAvailable()});}
    catch(error){if(node.isConnected)status.textContent=error.message;}
    finally{running=false;stop.hidden=true;if(node.isConnected){start.textContent='閉じる';start.disabled=false;start.onclick=()=>node.close();}await updateDownloadButtons();}
  };
}
function openDownload(item){
  if(!item||offlineLibrary)return;
  const node=dialog('端末へ暗号化ダウンロード',`<div class="modal-body"><h3>${esc(item.title)}</h3><p>本・動画・音声のデータはAES-256-GCMで暗号化してアプリ／ブラウザー内に保存します。閲覧許可と復号鍵は端末固有の鍵で保護します。オンライン時は権限を確認し、最後の接続から7日間はオフラインでも開けます。</p><p>メニューを閉じても転送を継続します。「転送状況」から確認・停止できます。Androidは通知の許可で進捗を表示します。ブラウザー終了・OSの強制停止時は中断する場合があります。</p><div class="download-quality" hidden><label>保存する画質<select aria-label="ダウンロード画質"></select></label><small>1アセットにつき1画質を保存します。変更すると以前の保存データを置き換えます。</small></div><progress class="download-progress" max="100" value="0" aria-label="ダウンロードの進行状況"></progress><p class="download-status" role="status">${bytes(item.size)}・端末の空き容量が必要です。</p><div class="modal-actions"><button class="button primary start-download">保存を開始／再開</button></div></div>`);
  const controller=new AbortController(),status=node.querySelector('.download-status'),button=node.querySelector('.start-download');
  node.addEventListener('close',()=>{updateDownloadButtons();},{once:true});
  if(item.kind==='video'){
    button.disabled=true;
    api(`/items/${item.id}/video`).then(info=>{
      if(!node.isConnected)return;
      const block=node.querySelector('.download-quality'),select=block.querySelector('select');
      block.hidden=!info.renditions?.length;
      select.innerHTML=(info.renditions??[]).map(q=>`<option value="${esc(q.quality)}">${esc(q.quality)} · ${bytes(q.size)}</option>`).join('');
      button.disabled=false;
    }).catch(error=>{if(node.isConnected)status.textContent=error.message;});
  }
  button.onclick=async()=>{
    button.disabled=true;
    try{await requestTransferNotifications();await downloadToDevice(item,({received,total})=>{if(node.isConnected){node.querySelector('progress').value=received/total*100;status.textContent=`${bytes(received)} / ${bytes(total)}`;}},controller.signal,node.querySelector('.download-quality select')?.value||undefined);if(node.isConnected)status.textContent='暗号化して保存しました。最終接続から7日以内はオフラインで開けます。再接続時に自動延長します。';await updateDownloadButtons();}
    catch(error){if(node.isConnected)status.textContent=error.name==='QuotaExceededError'?'端末の保存容量が不足しています。不要なダウンロードを削除してください。':error.message;}
    finally{if(node.isConnected)button.disabled=false;}
  };
}
function openDownloadManager(){
  const node=dialog('この端末のダウンロード','<div class="modal-body"><p>保存内容は暗号化されています。別アカウントとは共有せず、最終接続から7日間はオフラインで開けます。接続後に閲覧記録・続き位置・権限と期限を自動同期します。ここから削除してもサーバーの原本や閲覧履歴は消えません。</p><div class="download-list">読み込んでいます…</div></div>');
  const actor=getSession()?.user.id,endpoint=getEndpoint();
  async function reload(){
    try{const rows=await listDownloads();if(!node.isConnected || getSession()?.user.id!==actor || getEndpoint()!==endpoint)return;
      const list=node.querySelector('.download-list');list.innerHTML=rows.length?rows.map(row=>`<div class="download-row"><div><strong>${esc(row.manifest.title)}</strong><small>${row.state==='ready'?'暗号化保存済み':'未完了・再開可能'}</small></div><button class="button secondary" data-cache-open="${row.assetId}" ${row.state==='ready'?'':'disabled'}>開く</button><button class="button secondary" data-cache-remove="${row.assetId}">端末から削除</button></div>`).join(''):'<p>このアカウントのダウンロードはありません。</p>';
      list.querySelectorAll('[data-cache-open]').forEach(button=>button.onclick=()=>{const row=rows.find(row=>row.assetId===button.dataset.cacheOpen),m=row.manifest;node.close();openViewer(items.find(item=>item.id===row.assetId)??{id:row.assetId,title:m.title,kind:m.kind,pageCount:m.pageCount,size:m.files.reduce((n,f)=>n+f.size,0),mimeType:m.files[0].mime});});
      list.querySelectorAll('[data-cache-remove]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await removeDownload(button.dataset.cacheRemove);await updateDownloadButtons();if(offlineLibrary)await renderOfflineLibrary();await reload();}catch(error){report(error);button.disabled=false;}});
    }catch(error){if(node.isConnected)node.querySelector('.download-list').textContent=error.message;}
  }
  reload();
}
function progressLabel(item,position){
  if(!position)return '';
  if(!isTimedKind(item.kind))return position.completed?'読了':`続きから: ${position.page} / ${item.pageCount}${item.kind==='epub'?'章':'ページ'}`;
  const time=ms=>{const seconds=Math.floor((ms??0)/1000);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;};
  return position.completed?'最後まで再生済み（次回は最初から）':`続きから: ${time(position.positionMs)} / ${time(position.durationMs)}`;
}
function catalogContext(){
  const actor=getSession(),origin=getEndpoint(),revision=sessionRevision();
  return {partition:actor?offlinePartition(origin,actor.user.id):null,userId:actor?.user.id,current:()=>Boolean(actor&&getSession()?.user.id===actor.user.id&&getEndpoint()===origin&&sessionRevision()===revision)};
}
async function rememberCatalog(response,generation){
  const ctx=catalogContext(),current=()=>ctx.current()&&!isOfflineSession()&&generation===loadGeneration&&!catalogBulkBusy;
  if(!ctx.partition||!current())return;
  try{
    await rememberOfflineConfig(config);if(!current())return;
    const cache=await offlineCatalog(),catalog=await cache.save(ctx.partition,response,ctx.userId,{current});
    if(catalog&&current()){refreshDownloadedAnalysis(catalog);ensureDownloadWorker().catch(()=>{});const result=await cache.syncCovers(ctx.partition,catalog,(item,signal)=>authenticatedBlob(item.thumbnailUrl,signal),{current});if(result.failed&&!result.cancelled)throw Error('表紙の保存が未完了です。');}
  }catch{if(current()&&!metadataCacheWarning){metadataCacheWarning=true;toast('オフライン用の一覧・表紙の保存が未完了です。接続と端末の空き容量を確認してください。次回同期時に再試行します。');}}
}
async function libraryThumbnail(item,signal){
  const ctx=catalogContext();
  if(offlineLibrary){
    const cache=await offlineCatalog(),cover=await cache.cover(ctx.partition,item).catch(()=>null);
    const saved=cover||await downloadedThumbnail(item.id).catch(()=>null);
    if(!saved)throw Error('オフラインの表紙がありません。');return saved;
  }
  const blob=await authenticatedBlob(item.thumbnailUrl,signal);
  if(ctx.current()&&!signal?.aborted)offlineCatalog().then(cache=>cache.saveCover(ctx.partition,item,blob,{current:ctx.current})).catch(()=>{});
  return blob;
}
async function libraryRead(path,options){
  if(!offlineLibrary)return api(path,options);
  const match=/^\/items\/([0-9a-f-]{36})\/series$/.exec(path);
  if(!match)throw Error('オフラインでは変更できません。');
  const ctx=catalogContext(),catalog=await(await offlineCatalog()).load(ctx.partition);
  if(!ctx.current()||!catalog)throw Error('一覧情報の期限が切れました。オンラインで接続してください。');
  return offlineSeriesContext(offlineLibraryData??catalog,match[1]);
}
function applyOfflineShelf(){
  if(!offlineLibraryData)return;
  showNameIntegrity(offlineLibraryData,true);
  shelves=offlineLibraryData.shelves;
  if(activeShelf&&!shelves.some(s=>s.id===activeShelf))activeShelf=null;
  items=offlineLibraryData.items.filter(i=>activeShelf?i.shelfId===activeShelf:!shelves.find(s=>s.id===i.shelfId)?.private).map(item=>({...item,progress:cachedProgress(item)}));
  series=offlineLibraryData.series.filter(s=>activeShelf?s.shelfId===activeShelf:!shelves.find(sh=>sh.id===s.shelfId)?.private);
  playlists=offlineLibraryData.playlists??[];
  if(activeSeries&&!series.some(s=>s.id===activeSeries)){activeSeries='';seriesReturnView=null;}
}
function patchAvailability(){
  const available=new Map((offlineLibrary?offlineLibraryData?.items??items:items).map(item=>[item.id,item]));
  for(const row of historyRows){const state=available.get(row.id);if(state){row.offlineUnavailable=state.offlineUnavailable;row.offlineStatus=state.offlineStatus;}}
  for(const button of document.querySelectorAll('#items [data-open]')){
    const item=available.get(button.dataset.open),unavailable=offlineLibrary&&(!item||item.offlineUnavailable);button.disabled=unavailable;if(unavailable)button.setAttribute('aria-disabled','true');else button.removeAttribute('aria-disabled');const card=button.closest('.media-card');card?.classList.toggle('offline-unavailable',unavailable);
    card?.querySelector('.card-offline-status')?.remove();if(unavailable)button.title=item?.offlineStatus||'この端末には保存されていません';else button.removeAttribute('title');
  }
  videoPreviews?.setPaused('connection',offlineLibrary);
  for(const selector of ['#open-upload','#add-series','#add-shelf','#bulk-thumbnail','#download-catalog','.shelf-menu-toggle','.edit-series','.series-thumbnail'])for(const button of document.querySelectorAll(selector))button.disabled=offlineLibrary;
  const bulk=document.querySelector('#bulk-download');if(bulk)bulk.disabled=offlineLibrary||!displayedItems.some(item=>!item.pending);
  for(const button of document.querySelectorAll('.bulk-ai-tags,.bulk-ai-analyze'))button.disabled=offlineLibrary||!displayedItems.some(item=>!item.pending);
  const analysisStatus=document.querySelector('.bulk-ai-status');if(analysisStatus)analysisStatus.disabled=offlineLibrary;
  const playlistPlay=document.querySelector('.playlist-play');if(playlistPlay){const ids=new Set(playlists.find(row=>row.id===activePlaylist)?.assetIds??[]);playlistPlay.disabled=!items.some(item=>ids.has(item.id)&&!item.offlineUnavailable);}
  document.querySelector('#offline-library-notice')?.remove();
}
async function renderOfflineLibrary({generation=loadGeneration,markOffline=true}={}){
  const ctx=catalogContext(),current=()=>ctx.current()&&generation===loadGeneration;if(!ctx.partition)return false;
  const identity=await offlineIdentity(getEndpoint(),ctx.userId);if(!identity||!current())return false;
  const vault=await offlineVault(),cache=await offlineCatalog(),catalog=await cache.load(ctx.partition).catch(()=>null);
  const rows=await listDownloads();if(!current()||(!catalog&&!rows.some(r=>r.state==='ready')))return false;
  const visible=Boolean(document.querySelector('#items .media-card')),playable=new Set(visible?rows.filter(r=>r.state==='ready').map(r=>r.assetId):[]),data=offlineLibraryData=offlineCollection(catalog,rows,playable);
  if(visible){const saved=new Map(data.items.map(i=>[i.id,i]));for(const item of items)saved.set(item.id,{...item,offlineUnavailable:saved.get(item.id)?.offlineUnavailable??true,offlineStatus:saved.get(item.id)?.offlineStatus??'この端末には保存されていません'});data.items=[...saved.values()];data.shelves=shelves;data.series=[...new Map([...data.series,...series].map(row=>[row.id,row])).values()];}
  offlineLibrary=true;if(markOffline)await markSessionOffline();if(!current())return false;
  applyOfflineShelf();if(visible)patchAvailability();else{renderNav();renderItems();}
  // Paint cached folders and covers before checking every individual media
  // lease. A large download import is independent of list reads and never runs
  // on this critical path. Assets stay disabled until their lease is verified.
  const hydrate=async()=>{
    let next=0;const ready=rows.filter(r=>r.state==='ready');
    await Promise.all(Array.from({length:Math.min(4,ready.length)},async()=>{while(current()&&offlineLibraryData===data&&next<ready.length){
      const row=ready[next++],lease=await vault.lease(ctx.partition,row.manifest.id).catch(()=>null);
      if(lease){playable.add(row.assetId);lease.key='';}else playable.delete(row.assetId);await new Promise(resolve=>setTimeout(resolve,0));
    }}));
    if(current()&&offlineLibrary&&offlineLibraryData===data){const refreshed=offlineCollection(data,rows,playable);offlineLibraryData=refreshed;applyOfflineShelf();patchAvailability();}
  };
  setTimeout(()=>hydrate().catch(()=>{}),0);if(markOffline)void libraryHistory.ready();return true;
}
function synchronizeConnection({refreshLibrary=true}={}){
  if(synchronizing||!getSession())return synchronizing;
  synchronizing=(async()=>{
    const wasOffline=isOfflineSession()||offlineLibrary;
    const budget=connectionBudget({ms:10000});
    try{if(!await reconnectSession({signal:budget.signal}))return;
      await loadConfig({signal:budget.signal});
      if(shouldRefreshCatalog({requested:refreshLibrary,wasOffline})&&!pullRefresh?.active&&!refreshBusy)await refresh({background:true});
    }finally{budget.dispose();}
    if(isOfflineSession())return;
    ensureDownloadWorker().catch(()=>{});
    void syncDownloads({items,force:wasOffline}).catch(()=>{});
    await Promise.all([syncStoredProgress(),flushProgress(),flushAnalytics(),
      nativePlayerAvailable()?NativePlayer.synchronize({origin:getEndpoint(),token:getSession().token,userId:getSession().user.id}):null]);
  })().catch(error=>{if([401,403].includes(error.status)){window.dispatchEvent(new Event('mirea:unauthorized'));}}).finally(()=>{synchronizing=null;});
  return synchronizing;
}
window.addEventListener('mirea:downloads-imported',()=>{if(offlineLibrary)renderOfflineLibrary().catch(()=>{});else updateDownloadButtons().catch(()=>{});});
window.addEventListener('online',()=>synchronizeConnection());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)synchronizeConnection();});
setInterval(()=>synchronizeConnection({refreshLibrary:false}),30000);
async function loadConfig({signal}={}) {
  if (native && !getEndpoint()) return;
  try { if(isOfflineSession()){const cached=await offlineIdentity(getEndpoint(),getSession()?.user.id);config={...config,...cached?.config};}else config = { ...config, ...await api('/config',{signal}) }; configureAnalytics(config.analytics); await rememberOfflineConfig(config); } catch { /* the login action presents connection errors */ }
}
window.addEventListener('mirea:unauthorized', () => {
  stopAnalytics();
  loadGeneration++;
  document.querySelectorAll('dialog,.viewer-screen').forEach(node => node.close());
  items = []; shelves = []; activeShelf = null;
  renderAuth();
  toast('ログインの有効期限が切れました。もう一度ログインしてください。');
});
window.addEventListener('mirea:update-ready', event => toast(`アプリ ${event.detail} の更新を準備しました。「設定」またはログイン画面の「アプリの更新」で確認できます。`));
window.addEventListener('mirea:server-version',event=>{if(native&&event.detail.majorMismatch&&nativePlayerAvailable())NativePlayer.stop().then(()=>refreshNativePlayback()).catch(()=>{});});
initializeAppUpdates();
configureStartupUpdates(dialog);
syncAppearance(document.documentElement.dataset.theme);
initializeNativePlayback().catch(()=>{});
async function bootstrapLogin(){
  let budget,refreshBeforePlayback;
  root.innerHTML='<main class="reconnect-screen"><section><h1>Mireaを開いています</h1><p class="startup-status" role="status">ログインと端末の保存データを確認しています…</p></section></main>';
  const phase=text=>{const status=root.querySelector('.startup-status');if(status)status.textContent=text;};
  try{
    // A short deadline is useful only when a usable offline library can open.
    // First-time/uncached sessions must tolerate an ordinary slower response.
    const origin=getEndpoint(),revision=sessionRevision();
    const identity=await offlineIdentity(origin).catch(()=>null);
    if(origin!==getEndpoint()||revision!==sessionRevision())return;
    budget=connectionBudget({ms:identity?1200:10000});
    await initializeSession({signal:budget.signal});phase('サーバーの設定を確認しています…');await loadConfig({signal:budget.signal});if(getSession()){phase('閲覧記録の保存領域を準備しています…');await startAnalytics();renderShell();if(isOfflineSession()){if(!await renderOfflineLibrary())throw new Error('有効なオフライン一覧情報がありません。オンラインで一度接続してください。');}else{const cached=await renderOfflineLibrary({markOffline:false}).catch(()=>false);const updating=refresh({background:cached});if(!cached)refreshBeforePlayback=updating;}synchronizeConnection();}else renderAuth();}
  catch(error){
    libraryPoll?.();libraryPoll=null;pullRefresh?.dispose();pullRefresh=null;clearThumbnails();
    root.innerHTML=`<main class="reconnect-screen"><section><h1>サーバーに再接続</h1><p>${esc(['AbortError','TimeoutError'].includes(error.name)?'接続の確認が時間内に完了しませんでした。もう一度接続してください。':error.message)}</p><p class="muted">通信に失敗しても、保持したログインは解除しません。オンラインで認証を確認してからライブラリを開きます。</p><button class="button primary retry-connection">もう一度接続する</button><button class="button secondary show-login">ログイン画面を開く</button></section></main>`;
    root.querySelector('.retry-connection').onclick=()=>bootstrapLogin();root.querySelector('.show-login').onclick=()=>renderAuth();
  }finally{budget?.dispose();finishAppLaunch();}
  if(refreshBeforePlayback)await refreshBeforePlayback;
  if(getSession()&&root.querySelector('.app-layout'))await restoreLastPlayback();
}
async function restoreLastPlayback(){
  try{
    let active=false;
    if(nativePlayerAvailable())active=(await NativePlayer.status().catch(()=>({active:false}))).active;
    await restoreStoppedPlayback({items,open:openViewer,loadArtwork:libraryThumbnail,active:()=>active||Boolean(document.querySelector('.viewer-screen'))});
  }catch{/* An optional resume hint must not prevent opening the library. */}
}
await bootstrapLogin();
window.addEventListener('mirea:unauthorized',forgetPlayback);
window.addEventListener('mirea:analytics-status',event=>{
  for(const node of document.querySelectorAll('#analytics-delivery,#drawer-delivery'))node.textContent=event.detail==='pending'?'閲覧記録は端末で送信待ちです。再接続時に再送します。':'閲覧記録の一部を保存・送信できませんでした。';
});

function processingLabel(value={}){
  const names={probe:'メディアを解析中',encode:'メディアを変換中',validate:'配信データを検証中','image-validation':'ページ画像を検証中',thumbnail:'サムネイルを生成中',publish:'保存中',complete:'完了'};
  return (names[value.stage]??'処理待ち')+(value.page?` · ${value.page} / ${value.pages}ページ`:'')+(value.quality?' · '+value.quality:'')+(Number.isFinite(value.percent)?' · '+value.percent+'%':'');
}
function openUploadJobs(){
  const node=dialog('アップロード処理','<div class="modal-body"><p>変換はサーバーで継続します。失敗した動画の原本は自動削除しません。再試行するか、不要なら原本ごと取り消してください。</p><div class="upload-jobs" role="status">読み込み中…</div></div>');
  const actor=getSession()?.user.id,endpoint=getEndpoint();let timer;
  const current=()=>node.isConnected&&getSession()?.user.id===actor&&getEndpoint()===endpoint;
  async function reload(){
    try{
      const result=await api('/uploads');if(!current())return;
      const list=node.querySelector('.upload-jobs');
      list.innerHTML=result.uploads.length?result.uploads.map(job=>`<div class="upload-job"><strong>${esc(job.title)}</strong><p>${esc(job.state==='failed'?job.error:processingLabel(job.processing))}</p><small>${job.retainOriginal?'原本保持 ON':'原本保持 OFF（全処理成功後に削除）'}${job.sourceRetained?' · 失敗した原本を保持中':''}</small><div>${job.state==='failed'&&job.sourceRetained?`<button class="button secondary" data-job-retry="${job.id}">再試行</button>`:''}<button class="button secondary" data-job-cancel="${job.id}">取り消し・原本削除</button></div></div>`).join(''):'<p>処理中・失敗したアップロードはありません。</p>';
      list.querySelectorAll('[data-job-retry]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await api(`/uploads/${button.dataset.jobRetry}/retry`,{method:'POST'});await reload();}catch(error){report(error);button.disabled=false;}});
      list.querySelectorAll('[data-job-cancel]').forEach(button=>button.onclick=async()=>{if(!confirm('この処理を取り消し、アップロードした原本も削除しますか？'))return;button.disabled=true;try{await api(`/uploads/${button.dataset.jobCancel}`,{method:'DELETE'});await reload();}catch(error){report(error);button.disabled=false;}});
    }catch(error){if(current())node.querySelector('.upload-jobs').textContent=error.message;}
    if(current()){clearTimeout(timer);timer=setTimeout(reload,3000);}
  }
  node.addEventListener('close',()=>{clearTimeout(timer);refresh();},{once:true});reload();
}
