'use client';
import {useEffect} from 'react';import {useRouter} from 'next/navigation';import {evaluatePreviousDay} from '@/lib/actions/penalties';
export function DashboardPenaltyCheck(){const router=useRouter();useEffect(()=>{let live=true;evaluatePreviousDay().then(result=>{if(live&&result.evaluated)router.refresh()}).catch(()=>{});return()=>{live=false}},[router]);return null}
