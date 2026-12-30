export default defineAppConfig({
  entryPagePath: 'pages/today/index',
  pages: [
    'pages/today/index',
    'pages/train/index',
    'pages/body/index',
    'pages/profile/index',
    'pages/session/index',
    'pages/session-detail/index',
    'pages/body-log/index',
    'pages/goal/index',
    'pages/onboarding/index',
    'pages/plan-editor/index',
    'pages/index/index',
  ],
  window: {
    navigationStyle: 'custom',
    backgroundColor: '#F6F7F5',
    backgroundTextStyle: 'dark',
    navigationBarTextStyle: 'black',
  },
  tabBar: {
    color: '#6B7580',
    selectedColor: '#155EEF',
    backgroundColor: '#FFFFFF',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/today/index',
        text: '今日',
        iconPath: 'assets/tab/today.png',
        selectedIconPath: 'assets/tab/today-active.png',
      },
      {
        pagePath: 'pages/train/index',
        text: '训练',
        iconPath: 'assets/tab/train.png',
        selectedIconPath: 'assets/tab/train-active.png',
      },
      {
        pagePath: 'pages/body/index',
        text: '体态',
        iconPath: 'assets/tab/body.png',
        selectedIconPath: 'assets/tab/body-active.png',
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: 'assets/tab/profile.png',
        selectedIconPath: 'assets/tab/profile-active.png',
      },
    ],
  },
})
