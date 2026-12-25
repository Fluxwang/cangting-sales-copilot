import '@fontsource/noto-sans-sc/400.css'
import '@fontsource/noto-sans-sc/500.css'
import '@fontsource/noto-sans-sc/700.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { ApiError } from './api/client'
import './index.css'
import { router } from './router'

// iOS 聚焦小于 16px 的输入框会放大整页。限制最大缩放可以阻止它，iOS 上双指缩放仍然可用；
// 安卓上这个限制会连双指缩放一起禁掉，所以只对 iOS 设置
if (/iP(hone|ad|od)/.test(navigator.userAgent)) {
  document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover')
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 4xx 重试没有意义
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      staleTime: 30_000,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
