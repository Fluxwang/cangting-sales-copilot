import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { FollowUpPage } from './pages/FollowUpPage'
import { CardView } from './pages/materials/CardView'
import { MaterialsPage } from './pages/materials/MaterialsPage'
import { MemoView, ProductView } from './pages/materials/MemoView'
import { RecordingView } from './pages/materials/RecordingView'
import { WechatView } from './pages/materials/WechatView'
import { PeoplePage } from './pages/PeoplePage'

const home = <Navigate to="/projects/beihui-bridge/follow-up" replace />

export const router = createBrowserRouter([
  {
    path: '/projects/:projectId',
    Component: AppLayout,
    children: [
      { index: true, element: <Navigate to="follow-up" replace /> },
      { path: 'follow-up', Component: FollowUpPage },
      { path: 'people', Component: PeoplePage },
      {
        path: 'materials',
        Component: MaterialsPage,
        children: [
          { index: true, element: <Navigate to="recording" replace /> },
          { path: 'recording', Component: RecordingView },
          { path: 'wechat', Component: WechatView },
          { path: 'memo', Component: MemoView },
          { path: 'card', Component: CardView },
          { path: 'product', Component: ProductView },
        ],
      },
    ],
  },
  { path: '*', element: home },
])
