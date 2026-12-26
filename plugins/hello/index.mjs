export default { tools:{ greet: async({name='Mahamud'})=>({message:`Hello ${name} from JRVEIS plugin`}) },
 hooks:{ onStart: async()=> 'hello-ready' } };
