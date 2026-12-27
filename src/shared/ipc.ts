export const IPC = {
  appInfo: 'app:get-info',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  settingsSetApiKey: 'settings:set-api-key',
  settingsClearApiKey: 'settings:clear-api-key',
  chatStart: 'chat:start',
  chatAbort: 'chat:abort',
  chatEvent: 'chat:event',
  filesUpload: 'files:upload',
  filesSaveText: 'files:save-text',
  speechTts: 'speech:tts',
  speechAsr: 'speech:asr',
  openExternal: 'shell:open-external',
  setResolvedTheme: 'ui:set-resolved-theme'
} as const
