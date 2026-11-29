import yaml from 'js-yaml';

export const yamlModules = () => ({
  name: 'yaml-modules',
  transform(code, id) {
    if (id.endsWith('.yml')) return { code: `export default ${JSON.stringify(yaml.load(code))};`, map: null };
  },
});
