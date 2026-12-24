const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
app.setPath('userData', process.env.NSC_LAYOUT_TEST_DIR)
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  let win
  try {
    const repo = path.resolve(__dirname, '..')
    const script = (await esbuild.build({ stdin: { resolveDir: repo, sourcefile: 'layout-test.tsx', loader: 'tsx', contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { AudienceCanvas } from './src/renderer/src/components/outputs/AudienceCanvas';
      import { StageMonitorCanvas } from './src/renderer/src/components/outputs/StageMonitorCanvas';
      import { OperatorStudioView } from './src/renderer/src/views/OperatorStudioView';
      import { useStudioStore } from './src/renderer/src/store/useStudioStore';
      import { DEFAULT_SHORTCUTS } from './src/shared/keyboardShortcuts';
      const root = createRoot(document.getElementById('root'));
      const wait = () => new Promise(resolve => setTimeout(resolve, 100));
      const check = (ok, message) => { if (!ok) throw Error(message); };
      const profile = { id: 'test', screenType: 'audience', languageMode: 'both', primaryFontSize: 64,
        secondaryFontSize: 42, primaryColor: '#fff', secondaryColor: '#fc0', dimOpacity: 0, verticalAlign: 'center' };
      const state = { currentSlide: { primaryText: 'Ngợi khen Chúa\\nBằng cả tấm lòng', secondaryText: 'Praise the Lord\\nWith all my heart' },
        activeBackground: null, foregroundMedia: null, logoMedia: null, showLogo: false, clearText: false,
        clearBackground: false, blackout: false, audienceMessage: '' };
      window.runLayoutTests = async () => { try {
        for (const position of ['top','center','bottom']) {
          root.render(<AudienceCanvas profile={{...profile, verticalAlign: position}} liveState={state} />);
          await wait();
          const bounds = document.querySelector('[data-text-position="'+position+'"] > div').getBoundingClientRect();
          if (position === 'top') check(Math.abs(bounds.top-96)<1, 'Top preset margin changed: '+bounds.top);
          if (position === 'bottom') check(Math.abs(bounds.bottom-984)<1, 'Bottom preset margin changed: '+bounds.bottom);
          if (position === 'center') check(Math.abs(bounds.top+bounds.height/2-540)<1, 'Center preset changed');
        }
        const layout = { x: 75, y: 0, width: 30, align: 'right', languageGap: 12 };
        root.render(<AudienceCanvas profile={{...profile, verticalAlign: 'custom', customTextLayout: layout}}
          liveState={{...state, audienceMessage: 'Parent needed at check-in\\nPlease see the welcome team'}} />);
        await wait(); await wait();
        const text = document.querySelector('[data-text-position="custom"] > div');
        const bounds = text.getBoundingClientRect();
        const notice = document.querySelector('.top-8').getBoundingClientRect();
        check(bounds.top >= notice.bottom+31, 'Custom text overlaps audience notice');
        check(bounds.left >= 15 && bounds.right <= 1905, 'Text box outside screen');
        check(Math.abs(bounds.width-576)<1, 'Wrong custom text width');
        check(getComputedStyle(text.querySelector('p')).textAlign === 'right', 'Custom alignment missing');
        check(getComputedStyle(text).gap === '12px', 'Language gap missing');
        root.render(<AudienceCanvas profile={{...profile, verticalAlign: 'custom', customTextLayout: {...layout, y:100}}} liveState={state} />);
        await wait(); await wait();
        const bottom = document.querySelector('[data-text-position="custom"] > div').getBoundingClientRect();
        check(bottom.bottom<=1065, 'Custom bottom clipped');
        root.render(<AudienceCanvas profile={{...profile,verticalAlign:'custom',customTextLayout:{...layout,y:50},
          primaryTextStyle:{fontFamily:'Arial',bold:false,italic:true,stretch:120,tracking:2},
          secondaryTextStyle:{fontFamily:'Georgia',bold:true,italic:false}}} liveState={state} />);
        await wait(); await wait();
        const styled=document.querySelector('[data-text-position="custom"] > div');
        const first=styled.querySelector('p'),second=styled.querySelectorAll('p')[1];
        check(getComputedStyle(first).fontWeight==='400','Bold off not honored');
        check(getComputedStyle(first).fontStyle==='italic','Italic not honored');
        check(getComputedStyle(first).fontFamily.includes('Arial'),'Font family not honored');
        check(getComputedStyle(first).letterSpacing==='2px','Tracking not honored');
        check(Math.abs(first.getBoundingClientRect().width-styled.getBoundingClientRect().width)<2,'Stretched text overflows its box');
        check(getComputedStyle(second).fontStyle==='normal','Secondary italic off not honored');
        // Exercise the real operator handler and shortcut editor, with isolated fake IPC.
        let live = {...useStudioStore.getState().liveState, activeSongId:1, activeSlideGlobalIndex:0};
        let updates = 0;
        let profileSaves = 0;
        let savedBindings = null;
        const customKeys = structuredClone(DEFAULT_SHORTCUTS);
        customKeys.next = ['KeyN', 'PageDown']; customKeys.section2 = ['KeyC'];
        const song = (id) => ({id, titlePrimary:'Song '+id, titleSecondary:'', author:'', musicalKey:'G', bpm:72, updatedAt:'',
          arrangement:['v1','c1'], sections:[{id:'v1',type:'Verse',label:'Verse 1',slides:[{id:'v'+id,primaryText:'Verse',secondaryText:''}]},
          {id:'c1',type:'Chorus',label:'Chorus',slides:[{id:'c'+id,primaryText:'Chorus',secondaryText:''}]}]});
        window.nscApi = {
          getWindowMaximized: async()=>false,
          onWindowMaximized: callback=>{window.setTestMaximized=callback;return ()=>{}},
          windowControl: action=>{window.lastWindowAction=action},
          getShortcuts: async()=>customKeys,
          saveShortcuts: async(bindings)=>(savedBindings=bindings),
          onForwardedKey: callback=>{window.sendForwardedKey=callback;return ()=>{}},
          saveOutputProfile: async(profile)=>{profileSaves++;return [profile]},
          updateLiveState: async(patch)=>{updates++; live={...live,...patch}; return live;}
        };
        useStudioStore.setState({initialized:true, songs:[song(1),song(2)], selectedSongId:2, temporarySongs:{},
          liveState:live, outputProfiles:[{...profile, name:'Audience', enabled:false, assignedDisplayId:null, windowMode:'virtual'}],
          mediaAssets:[], audioTracks:[], serviceItems:[], displays:[]});
        root.render(<OperatorStudioView />); await wait();
        const press = (code,key=code,target=document.body)=>target.dispatchEvent(new KeyboardEvent('keydown',{code,key,bubbles:true,cancelable:true}));
        press('Digit2','2'); await wait(); check(updates===0,'Old section binding still active');
        press('KeyC','c'); await wait(); check(live.activeSongId===2 && live.currentSlide.id==='c2','Shortcut cued wrong song or section');
        const before = updates;
        press('KeyC','c',document.querySelector('input[placeholder="Filter library..."]')); await wait();
        check(updates===before,'Shortcut fired while typing');
        const button = text => [...document.querySelectorAll('button')].find(el=>el.textContent.trim()===text);
        window.__audio={plays:0,stops:0,disposes:0,closes:0,trackPauses:0,trackPlays:0};
        window.AudioContext=class {state='running';resume(){return Promise.resolve()}close(){window.__audio.closes++;return Promise.resolve()}};
        window.Audio=class {volume=1;loop=false;onended=null;constructor(url){this.src=url}play(){window.__audio.trackPlays++;return Promise.resolve()}pause(){window.__audio.trackPauses++}};
        button('Audio').click();await wait();
        document.querySelector('[data-pad-key="C"]').click();await wait();
        check(window.__audio.plays===1,'Pad did not start');
        for(const menu of ['Timers','Msgs','Keys','Screens','Bible','Edit','Reflow']){
          button(menu).click();await wait();
          check(document.querySelector('[aria-label="Now playing audio"]').textContent.includes('Warm Sanctuary'),'Now Playing missing in '+menu);
          check(window.__audio.stops===0 && window.__audio.closes===0,'Menu '+menu+' stopped pad');
          button('Audio controls').click();await wait();
          check(document.querySelector('[data-pad-key="C"]').getAttribute('aria-pressed')==='true','Playing key lost on returning from '+menu);
          check(window.__audio.plays===1,'Pad restarted on returning from '+menu);
          document.querySelector('[aria-label="Close audio controls"]').click();await wait();
          button('Show').click();await wait();button('Audio').click();await wait();
        }
        const sound=document.querySelector('[aria-label="Pad sound"]');const originalSound=sound.value;
        button('Timers').click();await wait();button('Audio controls').click();await wait();
        check(document.querySelector('[aria-label="Pad sound"]').value===originalSound,'Pad sound selection reset');
        document.querySelector('[aria-label="Close audio controls"]').click();await wait();button('Audio').click();await wait();
        button('Fade out audio').click();await wait();check(window.__audio.stops===1,'Global fade did not stop pad');
        button('Chord Progression').click();await wait();
        const beatsSelect=document.querySelector('[aria-label="Beats per chord"]');
        beatsSelect.value='1';beatsSelect.dispatchEvent(new Event('change',{bubbles:true}));await wait();
        const bpmSlider=document.querySelector('[aria-label="Chord progression tempo slider"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(bpmSlider,'180');
        bpmSlider.dispatchEvent(new Event('change',{bubbles:true}));
        bpmSlider.dispatchEvent(new Event('input',{bubbles:true}));await wait();
        document.querySelector('[data-add-chord-key="C"]').click();
        document.querySelector('[data-add-chord-key="G"]').click();
        document.querySelector('[data-chord-quality="min"]').click();await wait();
        document.querySelector('[data-add-chord-key="A"]').click();
        document.querySelector('[data-chord-quality="maj"]').click();await wait();
        document.querySelector('[data-add-chord-key="F"]').click();await wait();
        check(document.querySelectorAll('[aria-label="Chord progression sequence"] [role="listitem"]').length===4,'Progression chords not added');
        const playsBeforeProg=window.__audio.plays;
        document.querySelector('[aria-label="Play chord progression"]').click();await wait();
        check(window.__audio.plays===playsBeforeProg+1,'Chord progression did not start playing');
        check(document.querySelector('[aria-label="Now playing audio"]').textContent.includes('C → G → Am → F'),'Progression missing from Now Playing');
        check(document.querySelector('[aria-label="Now playing audio"]').textContent.includes('180 BPM'),'Tempo missing from Now Playing');
        await new Promise(resolve=>setTimeout(resolve,450));
        check(window.__audio.plays>=playsBeforeProg+2,'Chord progression did not advance on tempo');
        button('Timers').click();await wait();
        check(document.querySelector('[aria-label="Now playing audio"]').textContent.includes('C → G → Am → F'),'Progression stopped on menu switch');
        button('Audio').click();await wait();
        button('Fade out audio').click();await wait();
        check(window.__audio.stops===2,'Global fade did not stop chord progression');
        button('Single Key').click();await wait();
        useStudioStore.setState({audioTracks:[{id:80,title:'Test walk-in track',url:'nsc-media://asset/test.mp3',category:'Pre-Service Music'}]});await wait();
        document.querySelector('[data-audio-track-id="80"]').click();await wait();
        check(window.__audio.trackPlays===1,'Imported audio did not start');
        button('Timers').click();await wait();button('Edit').click();await wait();
        check(window.__audio.trackPauses===0,'Menu switch paused imported audio');
        check(document.querySelector('[aria-label="Now playing audio"]').textContent.includes('Test walk-in track'),'Track status missing');
        button('Fade out audio').click();await new Promise(resolve=>setTimeout(resolve,2000));
        check(window.__audio.trackPauses===0,'Track fade still stops too suddenly');
        await new Promise(resolve=>setTimeout(resolve,6300));
        check(window.__audio.trackPauses===1,'Explicit track fade did not pause');
        button('Show').click();await wait();
        button('Keys').click(); await wait(); button('Customize shortcuts').click(); await wait();
        press('KeyC','c'); await wait(); check(updates===before,'Shortcut fired behind dialog');
        const dialog = document.querySelector('[aria-label="Customize keyboard shortcuts"]');
        const nextRow = [...dialog.querySelectorAll('div')].find(el=>el.querySelector('span')?.textContent==='Next slide');
        [...nextRow.querySelectorAll('button')].find(el=>el.textContent.includes('Add key')).click(); await wait();
        press('KeyC','c',document.querySelector('[aria-label="Record shortcut for Next slide"]')); await wait();
        check(document.querySelector('[role="alert"]').textContent.includes('assigned more than once'),'Duplicate key not explained');
        press('KeyM','m',document.querySelector('[aria-label="Record shortcut for Next slide"]')); await wait();
        button('Save shortcuts').click(); await wait();
        check(savedBindings.next.includes('KeyM'),'Recorded shortcut was not saved');
        press('KeyM','m'); await wait(); check(updates===before+1,'Saved shortcut not used by operator');
        button('Audio').click(); await wait();
        const beforeClicker=updates;
        press('PageDown','PageDown',document.querySelector('[aria-label="Audio volume"]')); await wait();
        check(updates===beforeClicker+1,'Clicker PageDown blocked by range slider focus');
        press('PageDown','PageDown',document.querySelector('[aria-label="Pad sound"]')); await wait();
        check(updates===beforeClicker+2,'Clicker PageDown blocked by select focus');
        window.sendForwardedKey({code:'PageDown',key:'PageDown',ctrlKey:false,altKey:false,shiftKey:false,metaKey:false}); await wait();
        check(updates===beforeClicker+3,'Forwarded output window clicker key failed');
        const saveCountBeforeText=updates;
        const profileSavesBeforeText=profileSaves;
        document.querySelector('[aria-label="Maximize window"]').click();await wait();
        check(window.lastWindowAction==='maximize','Square maximize button failed');
        window.setTestMaximized(true);await wait();
        check(document.querySelector('[aria-label="Restore window"]'),'Restore state not reflected');
        button('Text').click(); await wait();
        check(document.querySelector('[aria-modal="true"][aria-label="Text formatting"]'),'Text editor is not a modal window');
        check(!document.querySelector('[aria-label="Language 1 font"]'),'Advanced font controls visible by default');
        button('Custom position').click();await wait();
        const setRange=async(label,value)=>{const el=document.querySelector('[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(value));el.dispatchEvent(new Event('input',{bubbles:true}));await wait();};
        await setRange('Text box width',30);
        check(useStudioStore.getState().outputProfiles[0].verticalAlign==='center','Draft position affected live output');
        button('Advanced text settings').click();await wait();
        const font=document.querySelector('[aria-label="Language 1 font"]');font.value='Georgia';font.dispatchEvent(new Event('change',{bubbles:true}));await wait();
        await setRange('Language 1 Height / vertical stretch',280);
        const heightNumber=document.querySelector('[aria-label="Language 1 Height / vertical stretch value"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(heightNumber,'280.5');heightNumber.dispatchEvent(new Event('input',{bubbles:true}));await wait();
        await setRange('Language 1 Line spacing',155);
        await setRange('Language 1 Letter spacing',1.5);
        document.querySelector('[aria-label="Reset Language 1 Letter spacing"]').click();await wait();
        check(document.querySelector('[aria-label="Language 1 Letter spacing value"]').value==='0','Individual control reset failed');
        check(!useStudioStore.getState().outputProfiles[0].primaryTextStyle,'Draft typography saved before Apply');
        check(updates===saveCountBeforeText && profileSaves===profileSavesBeforeText,'Draft changes sent live or save IPC');
        const textDialog=document.querySelector('[role="dialog"][aria-label="Text formatting"]');
        const previewP=textDialog.querySelector('[data-text-position] p');
        check(previewP, 'Preview missing: '+textDialog.innerHTML.slice(0,2500));
        check(Math.abs(parseFloat(getComputedStyle(previewP).fontSize)-179.52)<1,'Vertical stretch missing from draft preview');
        button('Apply').click();await wait();
        check(useStudioStore.getState().outputProfiles[0].customTextLayout.width===30,'Custom position did not apply');
        check(useStudioStore.getState().outputProfiles[0].primaryTextStyle.fontFamily==='Georgia','Font draft did not apply');
        check(useStudioStore.getState().outputProfiles[0].primaryTextStyle.verticalStretch===280.5,'Vertical stretch did not apply');
        check(useStudioStore.getState().outputProfiles[0].primaryTextStyle.lineHeight===155,'Line spacing did not apply');
        await setRange('Language 1 Width / stretch',160);
        const heightLabel=[...document.querySelectorAll('label')].find(label=>label.textContent==='Height / vertical stretch');
        heightLabel.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));await wait();
        check(document.querySelector('[aria-label="Language 1 Height / vertical stretch value"]').value==='100','Double-click label did not reset height');
        check(document.querySelector('[aria-label="Language 1 Width / stretch value"]').value==='160','Label reset changed another setting');
        check(useStudioStore.getState().outputProfiles[0].primaryTextStyle.verticalStretch===280.5,'Double-click reset affected live output');
        button('Basic').click();await wait();await setRange('Language 1 font size',110);
        document.querySelector('[aria-label="Language 1 font size"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));await wait();
        check(document.querySelector('[aria-label="Language 1 font size value"]').value==='64','Double-click slider did not reset size');
        check(profileSaves===profileSavesBeforeText+1,'Double-click reset saved before Apply');
        button('Reset text to defaults').click();await wait();
        check(useStudioStore.getState().outputProfiles[0].primaryTextStyle.verticalStretch===280.5,'Reset saved without Apply');
        button('Cancel').click();await wait();
        button('Text').click();await wait();button('Reset text to defaults').click();await wait();button('Apply').click();await wait();
        const resetProfile=useStudioStore.getState().outputProfiles[0];
        check(resetProfile.verticalAlign==='center' && resetProfile.languageMode==='both','Reset did not restore centered bilingual layout');
        check(resetProfile.primaryFontSize===64 && resetProfile.secondaryFontSize===42 && resetProfile.secondaryColor==='#FCD34D','Reset did not restore sizes/colors');
        check(!resetProfile.primaryTextStyle.fontFamily && !resetProfile.primaryTextStyle.verticalStretch,'Reset retained typography');
        check(resetProfile.id===profile.id && resetProfile.windowMode==='virtual','Reset changed screen configuration');
        button('Cancel').click();await wait();
        useStudioStore.setState({liveState:{...useStudioStore.getState().liveState,timerSeconds:-61,timerMode:'countdown'}});
        button('Timers').click();await wait();
        check(document.querySelector('[data-timer-state="OVERTIME"]').classList.contains('text-red-400'),'Operator overtime is not red');
        const pages=[1,2].map(page=>({id:30+page,title:'Page '+page,bin:'Sermon & Events',mediaType:'image',url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWo4AAAAASUVORK5CYII=',fitMode:'contain',documentId:'doc',documentTitle:'Test Sermon',documentPage:page,documentPages:2}));
        window.nscApi.importVisualMedia=async()=>pages;
        window.nscApi.onDocumentImportProgress=()=>()=>{};
        useStudioStore.setState({mediaAssets:[],selectedDocumentId:null,activeMediaBin:'Worship Designs'});await wait();
        const beforeImport=updates;
        button('+ Import Media').click();await wait();await wait();
        check(useStudioStore.getState().activeMediaBin==='Sermon & Events','Main import did not switch to sermon bin');
        check(updates===beforeImport,'Import changed the live output');
        check(document.querySelector('[aria-label="Show document page 1"]'),'Document deck did not open');
        document.querySelector('[aria-label="Show document page 1"]').click();await wait();
        press('KeyM','m');await wait();check(useStudioStore.getState().liveState.foregroundMedia.documentPage===2,'Document next key failed');
        const beforeSection=updates;press('KeyC','c');await wait();check(updates===beforeSection,'Song section shortcut fired in sermon deck');
        root.render(<StageMonitorCanvas profile={profile} liveState={{...useStudioStore.getState().liveState,timerSeconds:-61,timerMode:'countdown'}} />);await wait();
        check(document.body.textContent.includes('OVERTIME +01:01'),'Stage overtime missing');
        check(document.querySelector('[alt="Current sermon page"]'),'Stage sermon preview missing');
        // Verify per-screen line behavior (4 lines TV vs 2-line clip / 1+1 auto-fit LED) and Stage next-lyrics size
        const fourLineSlide={...useStudioStore.getState().liveState,...state,currentSlide:{primaryText:'Line 1\\nLine 2\\nLine 3\\nLine 4',secondaryText:'Sub 1\\nSub 2'},nextSlide:{primaryText:'Next 1\\nNext 2',secondaryText:'Next Sub'}};
        root.render(<AudienceCanvas profile={{...profile,preserveLineBreaks:true,maxLines:2,lineOverflowMode:'clip'}} liveState={fourLineSlide} staticMedia />);await wait();
        const ledClamped=document.querySelector('[data-text-position] p').textContent;
        check(ledClamped==='Line 1\\nLine 2','LED 2-line clip did not keep first 2 lines: '+ledClamped);
        const longFourLines={...useStudioStore.getState().liveState,...state,currentSlide:{primaryText:'Con hát ca ngợi\\nDanh Chúa cả đời con\\nChính con vẫn yêu\\nthương Chúa càng hơn',secondaryText:'I could sing Your Name for all my life\\nAnd still find more to love each time'}};
        root.render(<AudienceCanvas profile={{...profile,primaryFontSize:80,preserveLineBreaks:false,maxLines:1,lineOverflowMode:'fit',balanceLines:true}} liveState={longFourLines} staticMedia />);await wait();
        const ledFitP=document.querySelector('[data-text-position] p');
        check(ledFitP.textContent==='Con hát ca ngợi Danh Chúa cả đời con Chính con vẫn yêu thương Chúa càng hơn','LED auto-fit lost words: '+ledFitP.textContent);
        const fittedPx=parseFloat(getComputedStyle(ledFitP).fontSize);
        const fittedLh=parseFloat(getComputedStyle(ledFitP).lineHeight)||fittedPx*1.24;
        check(fittedPx<80 && ledFitP.getBoundingClientRect().height<=fittedLh*1.4,'LED 1+1 auto-fit did not shrink to 1 line: font='+fittedPx+' h='+ledFitP.getBoundingClientRect().height+' lh='+fittedLh);
        check(getComputedStyle(ledFitP).textWrap==='balance','Balance wrapped lines CSS missing');
        root.render(<StageMonitorCanvas profile={{...profile,screenType:'stage',nextPrimaryFontSize:58,nextSecondaryFontSize:44}} liveState={fourLineSlide} />);await wait();
        const nextEl=document.querySelector('[data-stage-next-primary]');
        const nextSecEl=document.querySelector('[data-stage-next-secondary]');
        check(nextEl && getComputedStyle(nextEl).fontSize==='58px','Stage NEXT primary font size not applied');
        check(nextSecEl && getComputedStyle(nextSecEl).fontSize==='44px','Stage NEXT secondary font size not applied');
        useStudioStore.setState({selectedDocumentId:null,liveState:{...useStudioStore.getState().liveState,...state},outputProfiles:[{...profile,name:'Audience screen',enabled:false,windowMode:'virtual',assignedDisplayId:null}]});
        root.render(<OperatorStudioView />);await wait();
        button('Text').click();await wait();
        button('Effects & Fade').click();await wait();
        await setRange('Text fade time',850);
        await setRange('Background blur',8);
        const textDialogBeforePreview=document.querySelector('[role="dialog"][aria-label="Text formatting"]');
        const prevPreviewText=textDialogBeforePreview.querySelector('[data-text-position] p').textContent;
        button('Preview fade').click();await wait();
        const nextPreviewText=textDialogBeforePreview.querySelector('[data-text-position] p').textContent;
        check(prevPreviewText!==nextPreviewText,'Preview fade button did not switch sample slides');
        button('Apply').click();await wait();
        check(useStudioStore.getState().outputProfiles[0].transitionDurationMs===850,'Text fade time did not apply');
        check(useStudioStore.getState().outputProfiles[0].backgroundEffect.blur===8,'Background blur did not apply');
        button('Reset text to defaults').click();await wait();button('Apply').click();await wait();
        check(useStudioStore.getState().outputProfiles[0].transitionDurationMs===300,'Reset did not restore default fade time');
        check(useStudioStore.getState().outputProfiles[0].backgroundEffect.blur===0,'Reset did not clear background blur');
        button('Advanced text settings').click();await wait();
        await setRange('Language 1 Height / vertical stretch',130);await wait();
        button('Cancel').click();await wait();
        // Verify 3-set switcher (Sunday Service, Worship Night, Event) and Up/Down reordering
        let currentItems=[
          {id:101,setId:'sunday',itemType:'song',targetId:1,sortOrder:0},
          {id:102,setId:'worship_night',itemType:'song',targetId:1,sortOrder:0},
          {id:103,setId:'worship_night',itemType:'song',targetId:2,sortOrder:1}
        ];
        window.nscApi.addServiceItem=async(itemType,targetId,setId='sunday')=>{
          currentItems=[...currentItems,{id:currentItems.length+200,setId,itemType,targetId,sortOrder:currentItems.length}];
          return currentItems;
        };
        window.nscApi.reorderServiceItems=async(orderedIds)=>{
          const rank=new Map(orderedIds.map((id,idx)=>[id,idx]));
          currentItems=currentItems.map(i=>rank.has(i.id)?{...i,sortOrder:rank.get(i.id)}:i).sort((a,b)=>a.sortOrder-b.sortOrder||a.id-b.id);
          return currentItems;
        };
        useStudioStore.setState({serviceItems:currentItems,activeServiceSet:'sunday'});await wait();
        button('Worship').click();await wait();
        check(useStudioStore.getState().activeServiceSet==='worship_night','Worship Night tab did not activate');
        document.querySelector('[aria-label="Move Song 2 up"]').click();await wait();
        const reorderedWorship=useStudioStore.getState().serviceItems.filter(i=>i.setId==='worship_night');
        check(reorderedWorship[0].targetId===2 && reorderedWorship[1].targetId===1,'Move Up did not reorder Worship Night set');
        button('Event').click();await wait();
        check(document.body.textContent.includes('Event'),'Event set header missing');
        // Verify AudienceCanvas staggered text & background transitions clean up outgoing layers cleanly (Next -> Prev).
        const animProfile = { ...profile, transitionStyle: 'fade', transitionDurationMs: 220, bgTransitionDurationMs: 220 };
        const bgOne = { id: 101, title: 'Bg 1', mediaType: 'atmosphere', url: 'rgb(17, 34, 51)', fitMode: 'cover', createdAt: '' };
        const bgTwo = { id: 102, title: 'Bg 2', mediaType: 'atmosphere', url: 'rgb(68, 85, 102)', fitMode: 'cover', createdAt: '' };
        const slideOne = { id: 's1', globalIndex: 0, primaryText: 'Alpha Verse', secondaryText: '' };
        const slideTwo = { id: 's2', globalIndex: 1, primaryText: 'Beta Chorus', secondaryText: '' };
        const waitMs = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        root.render(<AudienceCanvas staticMedia={false} profile={animProfile}
          liveState={{ ...state, currentSlide: slideOne, activeBackground: bgOne }} />);
        await waitMs(80);
        root.render(<AudienceCanvas staticMedia={false} profile={animProfile}
          liveState={{ ...state, currentSlide: slideTwo, activeBackground: bgTwo }} />);
        await waitMs(20);
        const activeBgEl = document.querySelector('[data-bg-slot="active"]');
        const outgoingBgEl = document.querySelector('[data-bg-slot="outgoing"]');
        check(Boolean(activeBgEl) && Boolean(outgoingBgEl), 'Two-slot background layers missing mid-switch');
        check(getComputedStyle(activeBgEl).opacity === '1', 'Incoming background dipped below opacity 1 (black glitch)');
        await waitMs(500);
        check(document.body.textContent.includes('Beta Chorus'), 'Next slide text missing after transition');
        check(!document.body.textContent.includes('Alpha Verse'), 'Previous slide text stuck after transition');
        check(document.body.innerHTML.includes('rgb(68, 85, 102)') && !document.body.innerHTML.includes('rgb(17, 34, 51)'), 'Outgoing background stuck after transition');
        root.render(<AudienceCanvas staticMedia={false} profile={animProfile}
          liveState={{ ...state, currentSlide: slideOne, activeBackground: bgOne }} />);
        await waitMs(500);
        check(document.body.textContent.includes('Alpha Verse'), 'Previous slide text missing when going back');
        check(!document.body.textContent.includes('Beta Chorus'), 'Next slide text stuck when going back');
        check(document.body.innerHTML.includes('rgb(17, 34, 51)') && !document.body.innerHTML.includes('rgb(68, 85, 102)'), 'Outgoing background stuck when going back');
        const bgImg = { id: 103, title: 'Bg Img', mediaType: 'image', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="%23336699"/></svg>', fitMode: 'cover', createdAt: '' };
        root.render(<AudienceCanvas staticMedia={false} profile={animProfile}
          liveState={{ ...state, currentSlide: slideTwo, activeBackground: bgImg }} />);
        await waitMs(500);
        check(document.body.innerHTML.includes('data:image/svg+xml') && !document.body.innerHTML.includes('rgb(17, 34, 51)'), 'Image background transition did not complete cleanly');

        // Verify Worship Songs list displays at most 10 recent songs unfiltered, while Filter library searches all songs.
        const fifteenSongs = Array.from({ length: 15 }, (_, idx) => song(idx + 1));
        useStudioStore.setState({ songs: fifteenSongs, recentSongIds: [1,2,3,4,5,6,7,8,9,10], selectedSongId: 1 });
        root.render(<OperatorStudioView />); await wait();
        const recentList = document.querySelector('[data-testid="recent-song-list"]');
        check(Boolean(recentList), 'recent-song-list container missing');
        check(recentList.textContent.includes('Song 10') && !recentList.textContent.includes('Song 15'), 'Unfiltered library did not limit to 10 recent songs');
        const filterInput = document.querySelector('input[placeholder="Filter library..."]');
        const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setInputValue.call(filterInput, 'Song 15');
        filterInput.dispatchEvent(new Event('input', { bubbles: true }));
        await wait();
        check(recentList.textContent.includes('Song 15'), 'Filter library did not search all songs in database');
        useStudioStore.getState().selectSongForDeck(15);
        setInputValue.call(filterInput, '');
        filterInput.dispatchEvent(new Event('input', { bubbles: true }));
        await wait();
        check(recentList.textContent.includes('Song 15'), 'Newly chosen song did not appear in 10 recent songs');
        check(!recentList.textContent.includes('Song 10'), 'Recent songs list exceeded 10 songs after adding Song 15');

        // Verify separate Videos section projects video with sound, keeps Motion Loops muted, and exposes transport controls.
        const loopBg = { id: 201, title: 'Loop Bg', bin: 'Motion Loops', mediaType: 'video', url: 'https://example.invalid/loop.mp4', fitMode: 'cover' };
        const soundVid = { id: 202, title: 'Sermon Intro', bin: 'Videos', mediaType: 'video', url: 'https://example.invalid/intro.mp4', fitMode: 'contain' };
        useStudioStore.setState({ mediaAssets: [loopBg, soundVid], liveState: { ...useStudioStore.getState().liveState, activeBackground: loopBg, foregroundMedia: null } });
        root.render(<OperatorStudioView />); await wait();
        button('Videos').click(); await wait();
        check(useStudioStore.getState().activeMediaBin === 'Videos', 'Videos bin tab did not activate');
        check(Boolean(document.querySelector('[data-testid="videos-transport-bar"]')), 'Videos transport bar missing');
        check(Boolean(button('+ Import Video')), '+ Import Video button missing in Videos tab');
        const mediaBinRect = document.querySelector('.studio-media-bin').getBoundingClientRect();
        const importBtnRect = button('+ Import Video').getBoundingClientRect();
        check(importBtnRect.height > 0 && importBtnRect.bottom <= mediaBinRect.bottom + 1 && importBtnRect.top >= mediaBinRect.top, '+ Import Video button clipped outside Media Bin');
        const soundCard = [...document.querySelectorAll('.cursor-pointer')].find((el) => el.textContent?.includes('Sermon Intro'));
        check(Boolean(soundCard), 'Sermon Intro card missing in Videos tab');
        soundCard.click(); await wait();
        check(useStudioStore.getState().liveState.foregroundMedia?.id === 202, 'Clicking video in Videos tab did not project it');
        check(useStudioStore.getState().liveState.videoPlayback?.playing === true && useStudioStore.getState().liveState.videoPlayback?.muted === false, 'Foreground video did not start playing with sound');
        document.querySelector('[aria-label="Pause live video"]').click(); await wait();
        check(useStudioStore.getState().liveState.videoPlayback?.playing === false, 'Pause live video button did not pause');
        document.querySelector('[aria-label="Mute live video"]').click(); await wait();
        check(useStudioStore.getState().liveState.videoPlayback?.muted === true, 'Mute live video button did not mute');
        document.querySelector('[aria-label="Unmute live video"]').click(); await wait();
        check(useStudioStore.getState().liveState.videoPlayback?.muted === false, 'Unmute live video button did not unmute');
        document.querySelector('[aria-label="Toggle live video loop"]').click(); await wait();
        check(useStudioStore.getState().liveState.videoPlayback?.loop === true, 'Loop toggle did not enable loop');
        const projLiveState = { ...useStudioStore.getState().liveState, activeBackground: loopBg };
        root.render(<AudienceCanvas staticMedia={false} profile={profile} allowForegroundAudio={true} liveState={projLiveState} />); await wait();
        const videosInCanvas = [...document.querySelectorAll('video')];
        const fgVideoEl = document.querySelector('[data-foreground-video-audio]');
        const bgVideoEl = videosInCanvas.find((el) => el !== fgVideoEl);
        check(Boolean(bgVideoEl) && bgVideoEl.muted === true, 'Background Motion Loop video was not kept muted');
        check(Boolean(fgVideoEl) && fgVideoEl.getAttribute('data-foreground-video-audio') === 'on' && fgVideoEl.muted === false, 'Primary Audience output did not enable sound on projected video');
        root.render(<AudienceCanvas staticMedia={false} profile={profile} allowForegroundAudio={false} liveState={projLiveState} />); await wait();
        check(document.querySelector('[data-foreground-video-audio]').getAttribute('data-foreground-video-audio') === 'muted' && document.querySelector('[data-foreground-video-audio]').muted === true, 'Secondary Audience output was not muted to avoid multi-screen echo');
        useStudioStore.setState({ foregroundAudioProfileId: 'test' });
        root.render(<OperatorStudioView />); await wait();
        const studioPreviewVidWithOutput = document.querySelector('[data-foreground-video-audio]');
        check(Boolean(studioPreviewVidWithOutput) && studioPreviewVidWithOutput.getAttribute('data-foreground-video-audio') === 'muted', 'Studio preview did not mute while output window owned audio');
        useStudioStore.setState({ foregroundAudioProfileId: null });
        await wait();
        const studioPreviewVidNoOutput = document.querySelector('[data-foreground-video-audio]');
        check(Boolean(studioPreviewVidNoOutput) && studioPreviewVidNoOutput.getAttribute('data-foreground-video-audio') === 'on' && studioPreviewVidNoOutput.muted === false, 'Studio preview did not take over video audio when no output window was open');
        document.querySelector('[aria-label="Stop live video"]').click(); await wait();
        check(useStudioStore.getState().liveState.foregroundMedia === null, 'Stop live video button did not clear foreground video');

        return { passed:true, presets:['top','center','bottom'], customNoticeClearance:true, alignment:true, width:true, spacing:true,
          customShortcuts:true, typingSuppression:true, modalSuppression:true, duplicateDetection:true, recordedBinding:true, previewApply:true };
      } catch(error) { return {error:error.message, stack:error.stack}; } };
    ` }, bundle: true, write: false, platform: 'browser', format: 'iife', tsconfig: path.join(repo, 'tsconfig.web.json'), plugins: [{name:'silent-audio-lifecycle',setup(build){build.onLoad({filter:/worshipPads\.ts$/}, args => {
      const source=fs.readFileSync(args.path,'utf8');return {loader:'ts',contents:source.slice(0,source.indexOf('export class WorshipPadEngine'))+`export class WorshipPadEngine { constructor(){} play(){window.__audio.plays++} stop(){window.__audio.stops++} setVolume(){} dispose(){window.__audio.disposes++} }`}
    })}}] })).outputFiles[0].text
    win = new BrowserWindow({ show: false, width: 1920, height: 1080,
      webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } })
    await win.loadURL('data:text/html,' + encodeURIComponent('<style>body{margin:0}#root{width:1920px;height:1080px}</style><div id="root"></div>'))
    const assets = path.join(repo, 'out/renderer/assets')
    await win.webContents.insertCSS(fs.readFileSync(path.join(assets, fs.readdirSync(assets).find(file => file.endsWith('.css'))), 'utf8'))
    await win.webContents.executeJavaScript(script)
    const result = await win.webContents.executeJavaScript('window.runLayoutTests()')
    await new Promise(resolve => setTimeout(resolve, 200))
    if(process.env.NSC_TEXT_SCREENSHOT) fs.writeFileSync(process.env.NSC_TEXT_SCREENSHOT,(await win.capturePage()).toPNG())
    if (result.error) throw new Error(result.stack)
    console.log(JSON.stringify(result))
  } catch (error) { console.error(error); process.exitCode = 1 }
  finally { win?.destroy(); app.exit(process.exitCode || 0) }
})
