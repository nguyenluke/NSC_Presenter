const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');const ts=require('typescript');const {EventEmitter}=require('node:events');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
test('saved outputs reopen on the same display, suspend while disconnected and resume without rewriting assignment',()=>{
  const primary={id:1,bounds:{x:0,y:0,width:1920,height:1080}},external={id:2,bounds:{x:1920,y:0,width:1920,height:1080}};
  let displays=[primary,external];const windows=[];
  class FakeWindow extends EventEmitter{
    constructor(options){super();this.options=options;this.bounds={x:options.x,y:options.y,width:options.width,height:options.height};this.destroyed=false;this.fullscreen=options.fullscreen;this.webContents=new EventEmitter();this.webContents.send=()=>{};windows.push(this)}
    isDestroyed(){return this.destroyed} close(){this.destroyed=true;this.emit('closed')} loadFile(){} loadURL(){} isFullScreen(){return this.fullscreen} getBounds(){return this.bounds} setFullScreen(value){this.fullscreen=value} setBounds(value){this.bounds=value} setAlwaysOnTop(){}
  }
  const screen=new EventEmitter();screen.getAllDisplays=()=>displays;screen.getPrimaryDisplay=()=>primary;
  const original=Module._load;Module._load=function(name,...args){if(name==='electron')return {BrowserWindow:FakeWindow,screen,app:{isPackaged:false,getAppPath:()=>process.cwd()}};return original.call(this,name,...args)};
  let DisplayRouter;try{({DisplayRouter}=require('../src/main/displayManager.ts'))}finally{Module._load=original}
  const profile={id:'audience',name:'Audience',enabled:true,assignedDisplayId:2,windowMode:'fullscreen'};const saved=JSON.stringify(profile);
  const router=new DisplayRouter('preload');router.syncOutputWindows([profile],{},null);
  assert.equal(windows.length,1);assert.equal(windows[0].options.fullscreen,true);assert.equal(windows[0].options.x,1920);
  displays=[primary];router.syncOutputWindows([profile],{},null);assert.equal(windows[0].destroyed,true);assert.equal(windows.length,1);
  displays=[primary,external];router.syncOutputWindows([profile],{},null);assert.equal(windows.length,2);assert.equal(windows[1].options.x,1920);assert.equal(JSON.stringify(profile),saved);
  router.closeAllOutputs();const restarted=new DisplayRouter('preload');restarted.syncOutputWindows([JSON.parse(saved)],{},null);assert.equal(windows.length,3);assert.equal(windows[2].options.fullscreen,true);
  restarted.syncOutputWindows([{...profile,enabled:false}],{},null);assert.equal(windows[2].destroyed,true);
});
