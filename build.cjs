const fs=require('fs');
const get=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const html=get('index.html').replace(/<script src="(.*?)"><\/script>/g,(_,f)=>'<script>\n'+get(f)+'\n</script>');
fs.writeFileSync(process.argv[2]||__dirname+'/VoltFlow.html',html);
