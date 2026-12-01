import React, { Suspense } from 'react'
import { Button } from './ui/button';
import { Show, SignInButton, UserButton, SignUpButton } from '@clerk/nextjs';
import Link from 'next/link';
import Image from 'next/image';


const Header = () => {
  return (
    <nav className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-10 py-3 border-b border-white/7 backdrop-blur-xl">
        {/* logo */}
        <Link href={"/"}/>
        <Image
        src={"/logo.png"}
        alt="Intervix Logo"
        width={100}
        height={100}
        className="h-11 w-auto"
        />
        <Link/>
        {/* Redirection Logic */}

        {/* Sign In */}
        <Suspense fallback={<div className="flex items-center gap-3 h-9" aria-hidden />}>
        <div className="flex items-center gap-3">
            <Show when="signed-out">
                {/* links */}
                {/* credits */}
                <SignInButton mode="modal">
                    <Button variant="ghost">
                        Sign In
                    </Button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <Button variant="gold">
                       Get Started
                    </Button>
                </SignUpButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
        </div>
        </Suspense>
    </nav>
  )
}

export default Header