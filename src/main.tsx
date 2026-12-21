import {registerBrowserTools} from './webmcp';
import React from 'react';import {createRoot} from 'react-dom/client';import {MantineProvider,createTheme} from '@mantine/core';import '@mantine/core/styles.css';import 'katex/dist/katex.min.css';import './styles.css';import App from './App';
const theme=createTheme({primaryColor:'forest',colors:{forest:['#edf7f1','#dcefe4','#c3e2d0','#a0d2b4','#76bf95','#4ba67a','#278a62','#176b50','#11583f','#0c4530']},primaryShade:7,fontFamily:'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',headings:{fontFamily:'Inter, system-ui, -apple-system, sans-serif',fontWeight:'700'},defaultRadius:'md',components:{Button:{defaultProps:{fw:600}},NumberInput:{defaultProps:{size:'sm'}},TextInput:{defaultProps:{size:'sm'}}}});
createRoot(document.getElementById('root')!).render(<React.StrictMode><MantineProvider theme={theme} defaultColorScheme="light"><App/></MantineProvider></React.StrictMode>);

registerBrowserTools();
