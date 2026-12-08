import { decorateBlock, loadBlock } from '../../scripts/aem.js';
import { getBlockConfig, getJsonFromUrl, getLanguage } from '../../scripts/jmp.js';
import { createTag } from '../../scripts/helper.js';

const translationsUrl = '/commons/trial-translations.json';

// Internal name of the hidden role field on the HubSpot form
const hubspotRoleFieldName = 'role';

const englishStrings = Object.freeze({
  Role: 'Role',
  'Select a role': 'Select a role',
  Student: 'Student',
  Professional: 'Professional',
  'Academic Educator or Researcher': 'Academic Educator or Researcher',
  Next: 'Next',
  'JMP free trial': 'JMP free trial',
  'Please select a role': 'Please select a role',
});

/**
 * Fetches the translated strings for the current page language.
 * Falls back to English for any string that is missing.
 * @returns {object} translated strings keyed by English source text
 */
async function getTranslations() {
  const json = await getJsonFromUrl(translationsUrl);
  const langStrings = json?.[getLanguage()]?.data?.[0];
  return { ...englishStrings, ...langStrings };
}

async function buildBlock(block) {
  decorateBlock(block);
  return loadBlock(block);
}

function buildBlockRow(name, value) {
  const rowDiv = createTag('div');
  const rowName = createTag('div', {}, name);
  const rowValue = createTag('div', {}, value);
  rowDiv.append(rowName, rowValue);
  return rowDiv;
}

function buildHubspotForm(config, role) {
  const parent = createTag('div');
  const hubspotWrapper = createTag('div', {
    class: 'hubspot-form block',
  });
  const region = buildBlockRow('region', 'na1');
  const portalId = buildBlockRow('portalId', config.portalId);
  const formId = buildBlockRow('formId', config.formId);
  const salesforceCampaignId = buildBlockRow('salesforceCampaignId', config.salesforceCampaignId);
  const redirect = buildBlockRow('redirectTarget', config.redirectTarget);
  const headline = buildBlockRow('headline', config.headline);
  const leadSource = buildBlockRow('leadSource', 'Demo Download');
  const lastAction = buildBlockRow('lastAction', 'Demo Download');
  hubspotWrapper.append(
    headline,
    region,
    portalId,
    formId,
    leadSource,
    lastAction,
    salesforceCampaignId,
    redirect,
  );
  hubspotWrapper.dataset.roleField = hubspotRoleFieldName;
  hubspotWrapper.dataset.role = role;
  parent.append(hubspotWrapper);
  const preformComp = document.querySelector('.trial-process-form-wrapper');
  const section = preformComp.parentElement;
  section.append(parent);
  buildBlock(hubspotWrapper);
}

function resolveSubmitLabel(config, t, selectedRole) {
  if (selectedRole === 'Teaching' && config.academicButtonText) {
    return t[config.academicButtonText] || config.academicButtonText;
  }
  const configuredLabel = config.submitButtonText || config.nextButtonText;
  if (configuredLabel) {
    return t[configuredLabel] || configuredLabel;
  }
  return t.Next;
}

function showMessageFrame(preform, className, htmlContent) {
  let frame = preform.parentElement.querySelector(`.${className}`);
  if (frame) {
    frame.innerHTML = htmlContent;
    frame.classList.remove('hidden');
  } else {
    frame = createTag('div', {
      class: className,
    });
    frame.innerHTML = htmlContent;
    preform.parentElement.appendChild(frame);
  }
  preform.classList.add('hidden');
  return frame;
}

function buildPreform(block, config, t) {
  const preform = createTag('form');

  const roleDiv = createTag('div', {
    class: 'role-field',
  });

  const roleLabel = createTag('label', {
    for: 'role',
  }, t.Role);

  const roleSelect = createTag('select', {
    id: 'role',
    name: 'role',
    required: 'required',
  });

  const defaultOption = createTag('option', {
    value: '',
  }, t['Select a role']);
  roleSelect.append(defaultOption);

  const professionalOption = createTag('option', {
    value: 'Professional',
  }, t.Professional);
  roleSelect.append(professionalOption);

  const academicOption = createTag('option', {
    value: 'Teaching',
  }, t['Academic Educator or Researcher']);
  roleSelect.append(academicOption);

  const studentOption = createTag('option', {
    value: 'Student',
  }, t.Student);
  roleSelect.append(studentOption);

  roleDiv.append(roleLabel, roleSelect);

  const submitBtn = createTag('input', {
    type: 'submit',
    value: resolveSubmitLabel(config, t, ''),
  });

  // Replace the browser's default required-field message with the translated one
  const updateRoleValidity = () => {
    roleSelect.setCustomValidity(roleSelect.value ? '' : t['Please select a role']);
    submitBtn.value = resolveSubmitLabel(config, t, roleSelect.value);
  };
  updateRoleValidity();
  roleSelect.addEventListener('change', updateRoleValidity);

  preform.addEventListener('submit', (event) => {
    event.preventDefault();
    event.stopPropagation();

    const formData = new FormData(preform);
    const selectedRole = formData.get('role');

    if (selectedRole === 'Student') {
      showMessageFrame(preform, 'student-message', config.studentMessage || '');
    } else if (selectedRole === 'Teaching') {
      const academicFrame = showMessageFrame(preform, 'academic-message', config.academicMessage || '');
      const trialBtnLabel = t[config.trialButtonText] || config.trialButtonText || t['JMP free trial'];
      const trialBtn = createTag('button', {
        type: 'button',
        class: 'academic-trial-btn button',
      }, trialBtnLabel);

      trialBtn.addEventListener('click', () => {
        buildHubspotForm(config, 'Teaching');
        preform.parentElement.classList.add('hidden');
      });

      academicFrame.append(trialBtn);
    } else if (selectedRole === 'Professional') {
      buildHubspotForm(config, selectedRole);
      preform.parentElement.classList.add('hidden');
    }
  });

  if (config.preformHeadline) {
    const headlineElement = typeof config.preformHeadline === 'string'
      ? createTag('p', {}, config.preformHeadline) : config.preformHeadline;
    const wrapDiv = createTag('div', { class: 'headline' }, headlineElement);
    preform.append(wrapDiv);
  }

  preform.append(roleDiv, submitBtn);
  block.append(preform);
}

export default async function decorate(block) {
  const config = getBlockConfig(block);
  const translations = await getTranslations();
  block.textContent = '';
  buildPreform(block, config, translations);
}
