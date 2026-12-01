import React, { Suspense } from 'react'

const AuthLayout = ({ children }) => {
  return (
    <div className="flex justify-center pt-36">
      <Suspense fallback={<div className="h-96 w-full" aria-hidden />}>
        {children}
      </Suspense>
    </div>
  )
}

export default AuthLayout