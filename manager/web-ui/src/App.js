import React, { Component } from 'react';
import './App.css';

import {connect} from 'react-redux';

import 'ace-builds/src-noconflict/ace';
import 'ace-builds/src-noconflict/theme-tomorrow';
import 'ace-builds/src-noconflict/mode-java';

import AceEditor from 'react-ace';

import { fetchVersions, setVersion } from './actions.js';
import { fetchExamples, hideExample, showExample } from './actions.js';
import { codeAddFile, codeSelectFile, codeRenameFile, codeEditFile } from './actions.js';
import { execReset, execSubmit } from './actions.js';
import { fetchPcaps, pcapSelected, pcapFileChanged } from './actions.js';
import { formatSubmit } from './actions.js';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faPlay, faXmark } from '@fortawesome/free-solid-svg-icons'
import { faEye } from '@fortawesome/free-regular-svg-icons'

import {Tab, Tabs, Button, ButtonGroup} from 'react-bootstrap';
import Pagination from 'react-bootstrap/Pagination';
import Container from 'react-bootstrap/Container';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import {Table} from 'react-bootstrap';
import {Modal} from 'react-bootstrap';

import { setHistoryToExample } from './tbhistory.js';

var DropDown = ({options, includeBlank, selected, onChange, testid}) => {
    if(includeBlank) {
        options = ['', ...options];
    }
    return (
        <select data-testid={testid} value={selected || ''} onChange={(e) => onChange(e.target.value)}>
          {options.map ? options.map(opt =>
            <option key={opt} value={opt}>{opt}</option>
          ) : null}
        </select>
    );
};


class BroVersions extends Component {
    change = v => this.props.onVersionChanged(v);
    render() {
        const { version, versions } = this.props.versions;
        return (
            <span>
                Zeek Version
                { ' ' }
                <DropDown options={versions} selected={version} onChange={this.change} testid="version-select" />
            </span>
        );
    }
};

//TODO: simpler way of doing this?
var ExampleDropDown = ({examples, includeBlank, selected, onChange}) => {
    var cur_selected = selected ? selected.path: '';
    return (
        <select data-testid="example-select" value={cur_selected} onChange={(e) => onChange(e.target.value)}>
          {examples.map(ex =>
            <option key={ex.path} value={ex.path}>{ex.parent ? ex.parent + ':' : ''} {ex.title}</option>
          )}
        </select>
    );
}

class BroEditor extends Component {
    handleCodeChanged(file, c) {
        this.props.onCodeChanged(file, c);
    }
    handleSelect(key) {
        if(key === 'ADD') {
            this.props.onAddFile();
        } else if(this.props.code.current === key && this.props.code.current !== 'main.zeek') {
            var new_name = prompt(`Rename ${this.props.code.current} to`, this.props.code.current);
            if (new_name && new_name !== '' && new_name !== this.props.code.current)
                this.props.onRenameFile(new_name);
        } else if(this.props.code.current !== key) {
            this.props.onSelectFile(key);
        }
    }

    render() {
        var add_button = <span><FontAwesomeIcon icon={faPlus} /> Add File</span>
        return (
        <div data-testid="editor">
            <Tabs animation={false} activeKey={this.props.code.current} onSelect={(e) => this.handleSelect(e)} id="Editor">
              {this.props.code.sources.map(c =>
              <Tab title={c.name} key={c.name} eventKey={c.name}>
                <AceEditor
                    width="100%"
                    showPrintMargin={false}
                    mode="zeek"
                    theme="tomorrow"
                    name={c.name}
                    value={c.content}
                    annotations={this.props.errors[c.name]}
                    onChange={ (contents) => {
                        this.handleCodeChanged(c.name, contents)
                    }}
                    editorProps={{$blockScrolling: true}}
                    setOptions={{useSoftTabs: false}}
                />
              </Tab>
              )}
              <Tab title={add_button} key="add" eventKey="ADD">Add</Tab>
            </Tabs>
        </div>
    )}
}

class BroExampleReadme extends Component {
    render() {
        const { example, onChange } = this.props;
        if (!example || !example.html) {
            return null;
        }
        var markup = {__html: example.html }
        var prev = example.prev ? <Pagination.Item previous onClick={() => onChange(example.prev.path)} data-testid="example-prev">Previous </Pagination.Item> : null;
        var next = example.next ? <Pagination.Item next     onClick={() => onChange(example.next.path)} data-testid="example-next">Next </Pagination.Item> : null;
        return (
            <div data-testid="example-readme">
                <Pagination style={{marginTop: 0}}>
                    {prev}
                    {next}
                </Pagination>
                <div dangerouslySetInnerHTML={markup} style={{height:"500px", overflowY:"auto"}} />
            </div>
        )
    }
}

var BroFileViewerDetailTable = ({record}) => {
    if (record == null)
        return null;
    return (
    <Table responsive striped condensed>
        <thead>
            <tr>
                <th>Field</th>
                <th>Type</th>
                <th>Value</th>
            </tr>
        </thead>
        <tbody>
            {record.map((r, id) =>
                <tr key={id}>
                    <td>{r[0]}</td>
                    <td>{r[1]}</td>
                    <td>{r[2]}</td>
                </tr>
            )}
        </tbody>
    </Table>
    )
}

class BroFileViewerModal extends Component {

  render() {
    const { file, recordNum, onPrev, onNext } = this.props;
    var record = null;
    var rowStatus = null;
    if (file && file.rows && file.rows.length && recordNum !== null) {
        var row = file.rows[recordNum]
        record = zip([file.header, file.types, row]);
        rowStatus = <span>Viewing record {recordNum+1} of {file.rows.length}</span>;
    }
    return (
      <Modal show={this.props.show} onHide={this.props.onHide} bsSize="large" aria-labelledby="contained-modal-title-lg">
        <Modal.Header closeButton>
          <Modal.Title id="contained-modal-title-lg">
          <ButtonGroup>
              <Button data-testid="modal-prev" onClick={() => onPrev()} disabled={this.props.recordNum === 0}>Prev</Button>
              <Button data-testid="modal-next" onClick={() => onNext()} disabled={this.props.recordNum === file.rows.length -1}>Next</Button>
          </ButtonGroup>
          {rowStatus}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body data-testid="detail-modal">
          <BroFileViewerDetailTable record={record} />
        </Modal.Body>
        <Modal.Footer>
          <Button data-testid="modal-close" onClick={this.props.onHide}>Close</Button>
        </Modal.Footer>
      </Modal>
    );
  }
}

class BroFileViewerTableTable extends Component {
    shouldComponentUpdate () {
        return false;
    }

    render() {
        const { file, onRowSelected } = this.props;
        return (
        <Table responsive striped condensed>
            <thead>
                <tr>
                    {file.header.map(h =>
                        <th key={h}>{h}</th>
                    )}
                </tr>
            </thead>
            <tbody className="Pointer">
                {file.rows.map((r, id) =>
                    <tr data-testid="log-row" key={id} onClick={() => onRowSelected(file, r, id)}>
                        {r.map((c, cid) =>
                            <td key={id + ' ' + cid}><div className="overflow">{c}</div></td>
                        )}
                    </tr>
                )}
            </tbody>
        </Table>
        )
    }
}

class BroFileViewerTable extends Component {
    constructor(props) {
        super(props);
        this.state = {showDetail: false, detailRecordNum: null};
    }
    showDetails = (file, record, row) => {
        this.setState({showDetail: true, detailRecordNum: row});
    }
    hideDetails = () => {
        this.setState({showDetail: false});
    }
    showPrev = () => {
        this.setState({detailRecordNum: this.state.detailRecordNum-1});
    }
    showNext = () => {
        this.setState({detailRecordNum: this.state.detailRecordNum+1});
    }
    render() {
        const { file } = this.props;
        return (
        <div>
        <BroFileViewerModal
            show={this.state.showDetail}
            file={file}
            recordNum={this.state.detailRecordNum}
            onHide={this.hideDetails}
            onNext={this.showNext}
            onPrev={this.showPrev}
        />
        <BroFileViewerTableTable file={file} onRowSelected={this.showDetails} />
        </div>
        )
    }
}

var BroFileViewerText = ({file}) => (
    <pre>{file}</pre>
)

var BroFileViewerDetail = ({file}) => {
    if(file.header) {
        return <BroFileViewerTable file={file} />
    } else {
        return <BroFileViewerText file={file} />
    }
}

class BroFileViewer extends Component {
    shouldComponentUpdate(nextProps) {
        return nextProps.files !== this.props.files;
    }
    render() {
        const { files } = this.props;
        if(!files || Object.keys(files).length === 0) {
            return <div/>;
        }
        let tab = files.hasOwnProperty("conn.log") ? "conn.log" : Object.keys(files)[0];
        return (
            <div data-testid="output-logs">
                <h2> Output Logs </h2>
                <Tabs animation={false} bsStyle='pills' id="Output Logs" defaultActiveKey={tab} >
                {Object.keys(files).map( (f) =>
                    <Tab title={f.replace(/.log$/, '')} key={f} eventKey={f}>
                        <BroFileViewerDetail file={files[f]} />
                    </Tab>
                )}
                </Tabs>
            </div>
        )
    }
}


var RunButton = ({status, pcap, onClick}) => {
    let disabled = true;
    let variant = "primary";
    let label;

    if (pcap.too_large) {
        variant = "danger";
        label = "The selected PCAP is too large to upload";
    } else if (pcap.uploading) {
        label = "Uploading pcap: {pcap.upload_progress}%";
    } else if (status) {
        label = status;
    } else {
        disabled = false;
        label =  <span>Run <FontAwesomeIcon icon={faPlay} /></span>;
    }

    return <Button data-testid="run-btn" disabled={disabled} bsStyle={variant} onClick={onClick}>{label}</Button>;
}

var TextMessage = ({header, text, className, testid}) => {
    if(!text) {
        return <div/>;
    }
    return (
        <div>
            <h2> { header } </h2>
            <pre data-testid={testid} className={className}>{ text }</pre>
        </div>
    );
}

export class App extends Component {
    componentDidMount() {
        this.props.dispatch(fetchExamples());
        this.props.dispatch(fetchVersions());
        this.props.dispatch(fetchPcaps());
    }
    versionSelected = (version) => {
        this.props.dispatch(setVersion(version))
    }
    exampleSelected = (example) => {
        setHistoryToExample(example);
        this.props.dispatch(execReset())
    }
    hideExample = () => {
        this.props.dispatch(hideExample())
    }
    showExample = () => {
        this.props.dispatch(showExample())
    }
    addFile = () => {
        this.props.dispatch(codeAddFile());
    }
    renameFile = (new_name) => {
        this.props.dispatch(codeRenameFile(new_name));
    }
    selectFile = (name) => {
        this.props.dispatch(codeSelectFile(name));
    }
    codeChanged = (name, contents) => {
        this.props.dispatch(codeEditFile(name, contents));
    }
    pcapChanged = (pcap) => {
        this.refs.file.value=null;
        this.props.dispatch(pcapSelected(pcap));
    }
    runCode = () => {
        this.props.dispatch(execSubmit());
    }
    formatCode = () => {
        this.props.dispatch(formatSubmit());
    }
    fileChanged = () => {
        var f = this.refs.file.files[0];
        this.props.dispatch(pcapFileChanged(f));
    }

    renderLoadLine() {
        const { examples } = this.props;
        var showHide = null;
        if ( examples.example && examples.example.html && examples.hidden)
            showHide = <Button data-testid="toggle-text" onClick={this.showExample} style={{cursor:'pointer'}}>Show Text <FontAwesomeIcon icon={faEye} /></Button>;
        else
            showHide = <Button data-testid="toggle-text" onClick={this.hideExample} style={{cursor:'pointer'}}>Hide Text <FontAwesomeIcon icon={faXmark} /></Button>;

        return (
            <Row> <Col sm={12}>
                Example: <ExampleDropDown examples={examples.examples} selected={examples.example} onChange={this.exampleSelected}/>
                { ' ' }
                {showHide}
            </Col> </Row>
        );
    }

    renderCodeRow() {
        const { versions, examples, code, pcap, exec } = this.props;
        var editor = <BroEditor
            code={code}
            errors={exec.errors}
            onAddFile={this.addFile}
            onRenameFile={this.renameFile}
            onSelectFile={this.selectFile}
            onCodeChanged={this.codeChanged} />


        var editorBox =
            <Container fluid={true}>
                 <Row>
                     {editor}
                 </Row>
                 <Row>
                    <Row className="show-container">
                        <Col sm={12} >
                        <BroVersions versions={versions} onVersionChanged={this.versionSelected} />
                        { '  ' }
                        Use PCAP <DropDown includeBlank={true} options={pcap.available} selected={pcap.pcap} onChange={this.pcapChanged} testid="pcap-select"/>
                        { '  ' }
                        Or { ' ' }
                        <label>
                            <input type="file" ref="file" onChange={this.fileChanged} data-testid="pcap-file" />
                        </label>
                        <Button data-testid="format-btn" variant="secondary" onClick={this.formatCode}>Format</Button>
                        { ' ' }
                        <RunButton status={exec.status} pcap={pcap} onClick={this.runCode} />
                        </Col>
                    </Row>
                 </Row>
             </Container>;


        if(examples.example && examples.example.html && !examples.hidden) {
            return (
                 <Row className="show-container">
                     <Col sm={4}>
                         <BroExampleReadme example={examples.example} onChange={this.exampleSelected} />
                     </Col>
                     <Col sm={8}>
                        {editorBox}
                     </Col>
                </Row>
            );
        } else {
            return (
                <Row className="show-container">
                    <Col sm={12}>
                        {editorBox}
                    </Col>
                </Row>
            );
        }
    }
    render() {
        const { exec } = this.props;
        return (
            <Container fluid={true}>
                {this.renderLoadLine()}
                <br/>
                {this.renderCodeRow()}
                <TextMessage header='Errors' text={exec.stderr} className="alert alert-danger" testid="errors" />
                <TextMessage header='Output' text={exec.stdout} testid="output" />
                <BroFileViewer job={exec.job} files={exec.files} />
            </Container>
        );
    }
}

function zip(arrays) {
    return arrays[0].map(function(_,i){
        return arrays.map(function(array){return array[i]})
    });
}

function mapStateToProps(state) {
  return {
    versions: state.versions,
    examples: state.examples,
    code: state.code,
    pcap: state.pcap,
    exec: state.exec
  };
}

export default connect(mapStateToProps)(App);
