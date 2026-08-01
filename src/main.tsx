import { Component, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
class ErrorBoundary extends Component<{children:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return{failed:true}}componentDidCatch(error:Error,info:ErrorInfo){console.error(error,info)}render(){return this.state.failed?<main style={{padding:40,maxWidth:600,margin:'auto'}}><h1>Stillday needs a refresh</h1><p>Your planner data remains safe in this browser. Reload the page; if the problem continues, restore a recent backup from Settings.</p><button onClick={()=>location.reload()}>Reload planner</button></main>:this.props.children}}
registerSW({onNeedRefresh(){if(confirm('A new version of Stillday is ready. Update now?'))location.reload()},onOfflineReady(){console.info('Stillday is ready offline')}})
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App/></ErrorBoundary>)
